source "https://rubygems.org"

# Production builds with this Gemfile (.github/workflows/pages.yml runs
# `bundle exec jekyll build`), as do the smoke and preview workflows, so
# local output matches what visitors see. Not tied to the GitHub Pages
# gem set: the classic Pages builder is no longer used.
gem "jekyll", "4.4.1"
gem "kramdown-parser-gfm"

# webrick is no longer bundled with Ruby >= 3.0; jekyll serve needs it.
gem "webrick", "~> 1.8"

# Ruby 3.4 removed base64, csv, and bigdecimal from the default gem set;
# Jekyll's transitive deps still require them.
gem "base64"
gem "csv"
gem "bigdecimal"
