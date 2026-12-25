#!/usr/bin/env python3
"""Write an aggregate FY2025 assessment-to-sale screen as CSV.

Read only the bundled MassGIS parcel snapshot. The output contains stage counts and
ratio statistics. Site addresses are checked for the issue's leading-zero filter.
"""

import argparse
from collections import Counter
import csv
from datetime import date
from decimal import Decimal, InvalidOperation
from pathlib import Path
from statistics import median
import sys


DEFAULT_INPUT = Path(__file__).resolve().parents[1] / "data" / "parcels.csv"
REQUIRED_FIELDS = ("fy", "ls_date", "ls_price", "use_code", "total_val", "site_addr")
USE_CODES = {"101", "102", "104", "105"}
STAGES = (
    "fiscal_year_2025",
    "valid_sale_date",
    "sale_year_2023_or_later",
    "numeric_sale_price",
    "sale_price_at_least_100000",
    "selected_residential_use",
    "positive_assessed_value",
    "site_without_leading_zero",
    "sale_price_multiple_of_1000",
)
STATS_HEADER = ("median_ratio", "cod_percent", "below_0_75", "above_1_25")


def amount(raw):
    try:
        value = Decimal(raw)
    except InvalidOperation:
        return None
    return value if value.is_finite() else None


def ratio_stats(ratios):
    if not ratios:
        return "", "", 0, 0
    center = median(ratios)
    cod = 100 * sum(abs(value - center) for value in ratios) / len(ratios) / center
    below = sum(value < Decimal("0.75") for value in ratios)
    above = sum(value > Decimal("1.25") for value in ratios)
    return f"{center:.8f}", f"{cod:.6f}", below, above


def analyze(stream):
    reader = csv.reader(stream, strict=True)
    header = next(reader, ())
    if any(header.count(name) != 1 for name in REQUIRED_FIELDS):
        raise ValueError("the parcel CSV must provide each required assessment column once")
    columns = [header.index(name) for name in REQUIRED_FIELDS]
    excluded = Counter()
    before_site, after_site, final = [], [], []
    records = 0
    for fields in reader:
        if not fields:
            continue
        if len(fields) != len(header):
            raise ValueError("the parcel CSV contains a row with the wrong number of fields")
        records += 1
        fiscal, sold, price_text, use_code, assessed_text, site = (fields[index].strip() for index in columns)
        if fiscal != "2025":
            excluded["fiscal_year_2025"] += 1
            continue
        try:
            sale = date.fromisoformat(sold)
        except ValueError:
            excluded["valid_sale_date"] += 1
            continue
        if sale.year < 2023:
            excluded["sale_year_2023_or_later"] += 1
            continue
        price = amount(price_text)
        if price is None:
            excluded["numeric_sale_price"] += 1
            continue
        if price < 100_000:
            excluded["sale_price_at_least_100000"] += 1
            continue
        if use_code not in USE_CODES:
            excluded["selected_residential_use"] += 1
            continue
        assessed = amount(assessed_text)
        if assessed is None or assessed <= 0:
            excluded["positive_assessed_value"] += 1
            continue
        ratio = assessed / price
        before_site.append(ratio)
        if site.startswith("0"):
            excluded["site_without_leading_zero"] += 1
            continue
        after_site.append(ratio)
        if price % 1000:
            excluded["sale_price_multiple_of_1000"] += 1
            continue
        final.append(ratio)

    statistics = {
        "positive_assessed_value": before_site,
        "site_without_leading_zero": after_site,
        "sale_price_multiple_of_1000": final,
    }
    remaining = records
    yield ("input", remaining, 0, "", "", "", "")
    for step in STAGES:
        remaining -= excluded[step]
        stats = ratio_stats(statistics[step]) if step in statistics else ("", "", "", "")
        yield (step, remaining, excluded[step], *stats)


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("input", nargs="?", type=Path, default=DEFAULT_INPUT, help="path to a parcel CSV")
    args = parser.parse_args()
    try:
        with args.input.open(encoding="utf-8-sig", newline="") as stream:
            rows = list(analyze(stream))
    except (OSError, UnicodeError, csv.Error, ArithmeticError):
        parser.error("could not read or reconcile the parcel CSV")
    except ValueError as error:
        parser.error(str(error))

    writer = csv.writer(sys.stdout, lineterminator="\n")
    writer.writerow(("stage", "remaining", "excluded_at_stage", *STATS_HEADER))
    writer.writerows(rows)


if __name__ == "__main__":
    main()
