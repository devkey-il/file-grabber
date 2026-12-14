# File Grabber

A Chrome extension that detects the files a web page loads or embeds and lets you download them: images, PDFs, documents, audio, video and HLS streams.
Everything runs locally in the browser. No server and no additional software required.

**Current version: 2.0**

---

## Features

**File detection**

The extension finds files using three methods:
- **Network capture**: Records the media and document requests the page makes while it loads.
- **Page scan**: Scans the page structure for linked and embedded files.
- **Deep scan**: Searches the page's own data and scripts for media that is not visible in the page structure.

**Supported sources**
- Images, PDFs and documents (DOCX, PPTX, XLSX, EPUB, ZIP).
- Audio: MP3, MPGA, MP2, M4A, M4B, AAC, WAV, WEBA, OGG, OGA, OPUS, FLAC, WMA, AIFF.
- Video: MP4, WEBM, MOV, M4V, MKV, AVI, FLV, WMV, MPEG/MPG, OGV, 3GP.
- **HLS streams (M3U8)**: Detection, quality selection and download by joining the stream segments (unencrypted streams only).
- **Google Drive**: Embedded files are linked to their official download address.
- **Dropbox**: Direct download.
- **Open Graph** tags.
- **Vimeo, SoundCloud and Wistia**: Detected and linked.

**Actions**
- Download selected images.
- Combine images into a single PDF.
- Download all audio or video files in one click.
- Save the page text.
- Copy all file links.

**MP3 converter**

Converts video or audio files to MP3 on your computer, at 128, 192 or 320 kbps, with an optional mono mode.

**Auto-scroll**

Scrolls long pages to the end so that files which load only while scrolling are captured as well.

**Interface**

A results page grouped by file type, dark mode, a remembered file name, and a counter showing the number and size of the selected files.

---

## Installation

1. Download the extension ZIP file from [Releases](../../releases/latest) and extract it.
2. **Important:** Move the `file-grabber` folder to a permanent location, for example `C:\Extensions\file-grabber`. Do not leave it in the Downloads folder.
3. In Chrome, go to `chrome://extensions`.
4. Turn on **Developer mode** in the top-right corner.
5. Click **Load unpacked** and select the `file-grabber` folder.

## Usage

1. Open the page that contains the files. The extension only captures files that load after it is installed, so refresh pages that were already open.
2. Click the extension icon in the Chrome toolbar.
3. Click **Show found files** to open the results page, or use the full-page scan to scroll the page automatically first.
4. Select the files you want and download them, combine images into a PDF, or save the page text.

## Updating from a Previous Version

Replace the files in the extension folder and click the reload arrow on the extension card in `chrome://extensions`.

---

## Permissions

| Permission | Purpose |
|---|---|
| `storage` | Stores the list of detected files for each tab and the chosen file name |
| `scripting` | Runs the page scan and auto-scroll inside the page |
| `downloads` | Saves the selected files to the Downloads folder |
| `webRequest` | Monitors the tab's network requests to capture media files the page loads |
| `tabs` | Identifies the active tab, opens the results page, and confirms a tab still exists before updating the counter |
| `<all_urls>` | Allows the extension to work on any website |

---

## Limitations

- YouTube and DRM-protected streams cannot be downloaded. This is by design.
- End-to-end HLS download has not yet been tested on a live stream. The stream logic and decoder have been tested.
- HLS output is saved as `.ts`. Some phones may require conversion to MP4.
- DASH streams (`.mpd`) are detected but cannot be downloaded yet.
- Vimeo, SoundCloud and Wistia are detected and linked, but not downloaded.
- MP3 conversion of very long files loads the entire audio into memory, so it is best suited to files of moderate size.
- Google Drive files larger than about 100 MB may require an extra confirmation and will not download directly.
- The extension is not available in the Chrome Web Store, so it is installed through Developer mode.

---

## Version History

**2.0**
- Detection of MPGA, MP2 and WEBA audio files.
- Updated interface design and project structure.

**1.9**
- Redesigned results page with a grouped toolbar and cleaner cards.

**1.8**
- Additional media sources: more file extensions, HLS and DASH references in code, Open Graph, Dropbox, Vimeo, SoundCloud and Wistia.

**1.7**
- Detection of embedded Google Drive files, linked to the official download address.

**1.6**
- Fixed a background error when the counter updated a tab that had been closed.

**1.5**
- Deep scan for media embedded in page data.
- Download all audio or video files in one click.

**1.4**
- Credit line.

**1.3**
- Auto-scroll for long pages.
- MP3 converter.
- Redesigned extension window.

**1.2**
- Extension logo.
- HLS quality selection.
- Usability improvements: selection counter and size, copy links, dark mode, remembered file name.

**1.1**
- Video and audio detection with preview players.

**1.0**
- Core release: detection of images, PDFs and documents loaded by the page, downloading, combining images into a PDF and saving page text.

---

## Project Files

All extension files are located in the [`file-grabber`](file-grabber) folder.

| File | Purpose |
|---|---|
| `manifest.json` | Extension configuration |
| `background.js` | Network capture and the per-tab file list |
| `popup.html`, `popup.js` | The window that opens when clicking the extension icon |
| `results.html`, `results.js` | The results page: file list, downloads, PDF creation and MP3 conversion |
| `lame.min.js` | MP3 encoder (lamejs) |
| `icons/` | Extension icons |
| `licenses/` | Licenses of the third-party components |

## Licenses

This extension uses one third-party component:
- **lamejs** 1.2.1 by Alex Zhukov ([github.com/zhuker/lamejs](https://github.com/zhuker/lamejs)), licensed under LGPL-3.0. It is a JavaScript port of the LAME MP3 encoder.

Full license texts are included in the `licenses` folder. **This folder must be included when distributing the extension.**

All other code, icons and assets are original to this project. © 2026 DevKey. All rights reserved.
