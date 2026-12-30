#!/usr/bin/env bash
# Prints the files.uploadV2 payload for edition $DATE (default: latest) to channel $CHANNEL.
set -euo pipefail
DATE="${DATE:-$(ls editions/*.json | sort | tail -1 | xargs basename -s .json)}"
[[ "$DATE" =~ ^[0-9]{4}-[0-9]{2}-[0-9]{2}$ && -f "editions/$DATE.pdf" ]] || { echo "No edition for '$DATE'" >&2; exit 1; }

jq --arg channel "$CHANNEL" --arg url "https://doylefermi-kv.github.io/the-news/$DATE/" '
  def esc: gsub("&"; "&amp;") | gsub("<"; "&lt;") | gsub(">"; "&gt;");
  (.date | strptime("%Y-%m-%d") | mktime | strftime("%A, %d %B %Y")) as $day
  | {
      channel_id: $channel,
      file: "editions/\(.date).pdf",
      filename: "the-news-\(.date).pdf",
      title: "The News, \($day)",
      initial_comment: ([
        "*<\($url)|The News>*, \($day)\(if .kind == "weekend" then " (weekend edition)" else "" end)",
        (.summary | esc), "",
        # The lead, then the top story from each of the other sections.
        ((.stories[:1] + (.stories[1:] | to_entries | group_by(.value.section) | map(.[0]) | sort_by(.key) | map(.value)))[:7][] | "•  \(.headline | esc)")
      ] | join("\n"))
    }' "editions/$DATE.json"
