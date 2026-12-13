# App Store listing (draft)

## Name (25/30)
STBX - IPTV Portal Player

## Subtitle (29/30)
Live TV guide, movies, series

## Keywords (99/100)
stalker,ministra,stb,emulator,epg,middleware,settopbox,cast,chromecast,airplay,subtitles,hevc,dolby

## Promotional text (138/170)
Bring your own portal. Live TV with a timeline guide, movies and series, Chromecast, AirPlay and Dolby audio, in a fast native app.

## Description (1443/4000)
STBX is a fast, native player for your own Stalker/Ministra portal. It includes no channels, movies or subscriptions: you sign in with the address and MAC details your provider gave you, and STBX plays what they offer.

LIVE TV, DONE PROPERLY
• A scrolling timeline guide with a "now" line, so you can see what's on across channels at a glance
• Grid and list layouts, categories, bookmarks and instant recall of your previous channel
• Touch and hold a channel to preview it

MOVIES AND SERIES
• Browse by the portal's own categories, with posters, ratings and seasons
• Pick your language and quality when a title has several versions
• Search across channels, movies and series, then resume where you left off

BUILT FOR THE BIG SCREEN AND THE SMALL ONE
• Chromecast, AirPlay and Picture in Picture
• Dolby Digital and Dolby Digital Plus audio, HEVC playback
• Online subtitles from OpenSubtitles, in the language you choose

KEEP TRACK
• Continue Watching and Recently Watched, which you can clear any time

LIGHT AND PRIVATE
• Native SwiftUI with Liquid Glass, built to stay cool and sip battery
• Your portal details stay on your device, in the Keychain
• No account, no ads, no tracking. Not sure yet? Try the built-in demo, which plays sample streams.

IMPORTANT: STBX IS ONLY A MEDIA PLAYER
STBX does not provide, sell, host, stream, index or recommend any channels, films, series, subscriptions or portals. Apart from the built-in demo, everything you watch is served by the provider whose details you enter. STBX is not affiliated with any provider, does not control or endorse what they offer, and cannot verify that they have the rights to it.

You are solely responsible for making sure you have the legal right to access and watch that content, and for following your provider's terms and the laws where you live. Send copyright and content complaints to the provider supplying the content. To the extent permitted by law, the developer of STBX accepts no liability for provider content or for how the app is used.

The built-in demo plays publicly available test streams and openly licensed Blender Foundation films.

## Review notes
STBX is a player for the user's own Stalker/Ministra portal. It ships with no content.
To review without a portal: on first launch tap "Explore the Demo". "Exit Demo" (on Home, or in the portal menu at the top right) returns to setup. The demo plays sample streams built into the app, so every feature (live guide, movies, series, player, Chromecast picker) can be exercised.
The app allows arbitrary HTTP loads (NSAllowsArbitraryLoads) because portals and their streams are commonly served over plain HTTP at user-supplied addresses; the user types the address themselves.
Local network access is requested only to find Chromecast devices. OpenSubtitles is optional.

## Category
Primary: Entertainment. Secondary: Photo & Video.

## Age rating
Answer "Unrestricted Web Access" = No; content depends on the user's provider, so check the questionnaire carefully, and expect 17+ to be safest.

## Screenshots (screenshots/)
Rendered with app-preview-craft (theme `pulse`, device `iphone-17-pro`) from demo-mode simulator captures kept in `screenshots/raw/`. iPhone 6.9" (1320x2868, 6 slides; also rendered at 6.3" 1206x2622 in `iphone-6.3/`) and iPad 13" (2064x2752, 4 slides). Upload in this order:
1. Your guide, at a glance (timeline guide)
2. Browse films in style (posters, languages)
3. Watch it on any screen (player: AirPlay, Picture in Picture, Guide, Jump to Live; iPhone only)
4. Make it yours (accent, background, typeface)
5. Resume in one tap (Saved: Continue Watching, bookmarks; iPhone only)
6. Live TV, done right (Home)

Demo posters are Blender Foundation artwork, CC BY 3.0 (credited in Settings > About). Screenshots show only demo content.

Re-render recipe (from raw/): `cli.mjs app-store raw/{guide,films,player,settings,saved,home}-iphone-6.9.png --theme pulse --device iphone-17-pro --size iphone-6.9 --set screen.cleanStatusBar=false --set device.glare=0 --set scene.env=0 --set scene.key.intensity=0.5` plus the six titles/subtitles above.
Why those settings: the theme's default reflections wash a dark UI with a white haze at the top of the phone (`scene.env=0` fixes it). The 17 Pro Max model is 440pt wide but the renderer sizes its black island for 402pt, which leaves a pill-in-pill; the 17 Pro model matches the island size and has the same screen proportions.
Raw captures come from a temporary launch hook (tab, settings sheet, seeded bookmarks and progress), not kept in the app; Live TV uses the Guide layout (`stbx_live_layout=guide`).
Weak spot: the Films slide has an empty lower half because the demo catalog has only three films.

## App Store Connect state (2026-12-11)
- Age rating saved: questionnaire answered truthfully (calculates to 4+), then "Override to Higher Age Rating" = 18+ (Apple's scale is 4+/9+/13+/16+/18+; there is no 17+). Shows 18+ in 173 regions, global 17+ for OS earlier than 26.
- Version 1.0 draft (English (Canada)): promotional text, description, keywords, support URL saved. Marketing URL and copyright left blank.
- Screenshots uploaded: iPhone slot ("iPhone with Dynamic Island, medium display") only accepts 1179x2556 or 1206x2622, so the 6.3" set (`iphone-6.3/`) is what was uploaded; Apple scales it to the other iPhone sizes. iPad 13" slot got `ipad-13/` (4 slides).
- Not done: app name/subtitle (App Information), App Privacy answers, build selection, review contact info and notes, pricing, submit.
- Dec 7 beta review of build 1: rejected under 2.1(a), Information Needed. Apple could not access the app and asks for a demo account or a full demo mode (a video is not enough). Fix: put the "Review notes" above into the review notes (TestFlight > Test Information and the 1.0 version page), sign-in not required, then submit a newer build and reply in the thread.
- Builds on App Store Connect (2026-12-12): 1 to 10; build 11 uploaded at 14:52 EST (includes the category picker and the not-yet-committed onboarding redesign).

## Before submitting
- Read Apple Ads popularity for: stalker portal, ministra, stb emulator; adjust keywords.md.
- Privacy "nutrition label": data collected = none by the developer; OpenSubtitles is optional and user-initiated.
- Age rating: see above; expect 17+ safest.
- Support URL and Privacy URL: the stbx.vercel.app pages (merge website PR #1 first).

## App Store Connect state (2026-12-12, supersedes "Not done" above)
- Saved: name, subtitle, categories, privacy policy URL, copyright, promotional text, description and keywords (no Trakt), review notes (version page and TestFlight), review contact, sign-in not required, build 15 attached.
- Still open: App Privacy answers (publish), content rights, price, availability, then Add for Review and submit. Release is set to automatic after approval.
- Price free; 174 countries (not China mainland); App Privacy published as Data Not Collected; disclaimer added to description and review notes. Buy Me a Coffee stays on the website only (guideline 3.1.1). Open: content rights answer, submit.
- Tips: consumables com.stbx.app.tip.{small,medium,large} at US$1.99/4.99/9.99 created with screenshot (iap/). Build 16 attached. Terms page live at /terms.html. The tips must be added to the version 1.0 review submission. Open: content rights answer, submit.
- 2026-12-12 night: build 18 attached; draft submission holds version 1.0 + 3 tips, NOT submitted (content rights answer to confirm). Website live with iPhone/iPad "coming soon" (PR #3); add the App Store link after approval.
- 2026-12-13: version 1.0 approved and live (https://apps.apple.com/app/stbx-iptv-portal-player/id6844223466), free, rated 17+.
- 2026-12-13: tip purchase tested on the store build and works.
