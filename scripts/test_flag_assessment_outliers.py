import csv
import io
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

from scripts.flag_assessment_outliers import REQUIRED_FIELDS, analyze


def summarize(rows):
    stream = io.StringIO()
    writer = csv.writer(stream)
    writer.writerow(REQUIRED_FIELDS)
    writer.writerows(rows)
    stream.seek(0)
    return {stage: tuple(values) for stage, *values in analyze(stream)}


class AssessmentScreenTest(unittest.TestCase):
    def test_exclusions_reconcile_and_ratio_band_boundaries_are_inclusive(self):
        fixture = [
            ("2024", "2024-06-01", "100000", "101", "90000", "synthetic location"),
            ("2025", "bogus", "100000", "101", "90000", "synthetic location"),
            ("2025", "2022-01-01", "100000", "101", "90000", "synthetic location"),
            ("2025", "2024-06-01", "Inf", "101", "90000", "synthetic location"),
            ("2025", "2024-06-01", "99999", "101", "90000", "synthetic location"),
            ("2025", "2024-06-01", "100000", "999", "90000", "synthetic location"),
            ("2025", "2024-06-01", "100000", "101", "0", "synthetic location"),
            ("2025", "2024-06-01", "100000", "101", "90000", "0 synthetic location"),
            ("2025", "2024-06-01", "100001", "101", "90000", "synthetic location"),
            ("2025", "2023-01-01", "100000", "101", "65000", "synthetic location"),
            ("2025", "2024-06-01", "100000", "102", "75000", "synthetic location"),
            ("2025", "2024-06-01", "100000", "104", "100000", "synthetic location"),
            ("2025", "2024-06-01", "100000", "105", "125000", "synthetic location"),
            ("2025", "2024-06-01", "100000", "101", "135000", "synthetic location"),
        ]
        stages = summarize(fixture)
        self.assertEqual(stages["input"][:2], (14, 0))
        self.assertEqual([stage[1] for stage in stages.values()], [0] + [1] * 9)
        self.assertEqual(stages["positive_assessed_value"][:2], (7, 1))
        self.assertEqual(stages["site_without_leading_zero"][:2], (6, 1))
        self.assertEqual(stages["sale_price_multiple_of_1000"], (5, 1, "1.00000000", "24.000000", 1, 1))

    def test_empty_study_has_no_ratio_metrics(self):
        self.assertEqual(summarize([])["sale_price_multiple_of_1000"], (0, 0, "", "", 0, 0))

    def test_cli_rejects_invalid_shape_without_echoing_input_values(self):
        script = Path(__file__).with_name("flag_assessment_outliers.py")
        with tempfile.TemporaryDirectory() as scratch:
            bad_csv = Path(scratch, "bad-input.csv")
            bad_csv.write_text(",".join(REQUIRED_FIELDS) + "\nsynthetic-sensitive-value\n", encoding="utf-8")
            result = subprocess.run([sys.executable, str(script), str(bad_csv)], capture_output=True, text=True)
        self.assertEqual(result.returncode, 2)
        self.assertEqual(result.stdout, "")
        self.assertIn("wrong number of fields", result.stderr)
        self.assertNotIn("synthetic-sensitive-value", result.stderr)


if __name__ == "__main__":
    unittest.main()
