# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Self-hosters and privacy-minded viewers who want to watch Twitch streams without a Twitch account, ads, or tracking. They deploy the app themselves via Docker and use it on desktop and mobile browsers.

## Product Purpose

A self-hosted, privacy-focused Twitch frontend: watch any live stream with chat and stream info, with nothing to sign up for. Optional local accounts (PocketBase) add follows, labels, multiview, per-user settings and live notifications for followed channels. Success is a viewer who opens their own instance and just watches.

## Positioning

Zero-config and private: one `docker compose up`, no API keys, no Twitch account, no tracking or ads. It talks only to Twitch's public, unauthenticated endpoints, and chat connects browser-direct over anonymous IRC. Twitch.tv cannot truthfully claim this.

## Operating Context

Self-hosted behind the user's own Docker host. Backend (FastAPI) remuxes video via streamlink + ffmpeg and serves cached stream metadata; chat runs in the browser; PocketBase stores optional accounts. Used for long, passive viewing sessions as well as quick channel switching and multi-stream watching.

## Capabilities and Constraints

- Frontend: SvelteKit + Tailwind; routes for home, channel, multiview, login/register, settings.
- Per-user settings: default quality, theme (dark/light), chat collapsed, live notifications, third-party emotes.
- Third-party emotes (7TV, BetterTTV, FrankerFaceZ) are off by default and need an account to enable, since those hosts see the viewer's IP and channel. Anonymous viewers never contact them.
- Mobile layout exists for the channel view.
- Anonymous use must keep working without any account or configuration.

## Brand Commitments

The name is "streamwatch" (lowercase) and is fixed. Dark and light themes are both supported.

## Product Principles

- Zero setup is a feature: never add required configuration, keys, or sign-ups.
- Privacy is non-negotiable: no tracking, and by default no third-party calls beyond Twitch's public endpoints. The only exception is the opt-in emote providers (7TV, BetterTTV, FrankerFaceZ). Any new third party must also be opt-in, and the setting must explain what it exposes.
- Accounts are optional enhancements; the anonymous path stays complete.
- The stream is the content; the interface stays out of its way.
- Works equally well on desktop and mobile web.

## Accessibility & Inclusion

No formal standard established; follow sensible basics (contrast in both themes, keyboard operability, readable chat).
