# Changes

## Downloaders (fixed)
- .tiktok: validates the link, URL-encodes it, tries two tikwm hosts, sends a friendly error instead of a raw one.
- .tiktokphoto (alias .ttphoto): sends photo-slideshow posts as images.
- .tiktokmusic (aliases .ttmusic, .tiktokaudio): sends the TikTok audio track.
- .song (aliases .music, .play): audio-format detection fixed, tiny/error responses rejected, fallback across 4 sources, friendly error message.

## New commands (no external API needed)
- .time, .calc <expr>, .coinflip (.flip), .dice [sides], .8ball <question>, .reverse <text>, .wc <text>

## Config
- Telegram token is read from the TG_BOT_TOKEN environment variable (it was hardcoded before).
- Optional BOT_TIMEZONE env var for .time (default UTC).
