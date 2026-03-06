# Event Photo Booth

A real-time photo sharing app for corporate events and parties. Guests take selfies with colleagues, tag who's in the photo, and watch them appear on a big display screen in real-time. Includes a leaderboard to gamify networking and a lottery system for prize drawings.

## Features

- **Mobile camera interface** with decorative frames and pixel art stickers
- **Pixel art theme** with customizable colors and fonts
- **Employee tagging system** - encourages cross-team networking
- **Live display screen** - photos appear in real-time on TV/projector
- **Admin panel** - manage employees, photos, and event settings
- **Leaderboard** - tracks photo counts per participant
- **Lottery system** - prize drawing for eligible participants (configurable threshold)
- **Desktop upload** - PNG upload for guests without camera access
- **Custom pixel art avatars** - optional per-employee sprite avatars

## Architecture

```
Browser Clients <--Socket.io--> Node.js Server (Express)
       |
       v
   Supabase (PostgreSQL + Storage + Realtime)
```

- **Frontend**: Pure HTML/CSS/JavaScript — no build tools, no frameworks
- **Server**: Node.js + Express + Socket.io (stateless relay for real-time events)
- **Database**: Supabase (PostgreSQL + Cloud Storage + Realtime subscriptions)
- **HTTPS**: Cloudflare Tunnel or any reverse proxy (required for mobile camera)

## Project Structure

```
event-photo-booth/
├── index.html              # Guest booth — camera, photo upload, tagging
├── display.html            # Event display screen (TV/projector fullscreen)
├── admin.html              # Admin panel — employees, photos, settings, QR
├── lottery.html            # Prize drawing for eligible participants
├── server.js               # Node.js server (Socket.io event relay)
├── supabase-config.js      # Supabase credentials (edit this first!)
├── supabase-client.js      # Supabase REST API wrapper
├── avatar_map.js           # (Generated) employee-to-avatar mapping
├── package.json
├── assets/
│   └── pixel_art_no_bg/    # (Optional) pixel art avatars by team
│       └── TeamName/
│           └── Name_sprite.png
└── utils/
    ├── generate_avatar_map.js   # Auto-match avatars to employees
    └── employee_csv_handler.js  # CSV import/export utility
```

## Setup Guide

### Step 1: Create a Supabase Project

1. Go to [supabase.com](https://supabase.com) and create a free account
2. Create a new project (any region, note your project URL and anon key)

### Step 2: Set Up the Database

Open the **SQL Editor** in your Supabase dashboard and run the following SQL:

```sql
-- =============================================
-- EMPLOYEES TABLE
-- =============================================
CREATE TABLE employees (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    name TEXT NOT NULL,
    department TEXT NOT NULL,
    avatar TEXT DEFAULT '👤',
    created_at TIMESTAMPTZ DEFAULT now()
);

-- Enable RLS (Row Level Security)
ALTER TABLE employees ENABLE ROW LEVEL SECURITY;

-- Allow public read/write (for event simplicity — restrict for production)
CREATE POLICY "Allow public access to employees"
    ON employees FOR ALL
    USING (true)
    WITH CHECK (true);

-- =============================================
-- PHOTOS TABLE
-- =============================================
CREATE TABLE photos (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    photographer_id TEXT NOT NULL,
    photographer_name TEXT NOT NULL,
    photographer_department TEXT,
    photographer_avatar TEXT DEFAULT '👤',
    image_path TEXT NOT NULL,
    tagged_employees JSONB DEFAULT '[]',
    display_status TEXT DEFAULT 'queued' CHECK (display_status IN ('queued', 'displaying', 'done')),
    queue_position INTEGER DEFAULT 0,
    displayed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE photos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow public access to photos"
    ON photos FOR ALL
    USING (true)
    WITH CHECK (true);

-- =============================================
-- SETTINGS TABLE (key-value store)
-- =============================================
CREATE TABLE settings (
    key TEXT PRIMARY KEY,
    value TEXT,
    updated_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow public access to settings"
    ON settings FOR ALL
    USING (true)
    WITH CHECK (true);

-- Insert default settings
INSERT INTO settings (key, value) VALUES
    ('display_time', '5'),
    ('required_photos', '2'),
    ('allow_same_team', '"no"'),
    ('qr_code_url', '""'),
    ('booth_url', '""');
```

### Step 3: Create a Storage Bucket

1. In Supabase dashboard, go to **Storage**
2. Click **New Bucket**
3. Name it `party-photos`
4. Check **Public bucket** (so photos can be displayed without auth)
5. Set file size limit to 10 MB

Then add a storage policy to allow uploads. Go to **Storage > Policies** and add:

```sql
-- Allow public uploads to the party-photos bucket
CREATE POLICY "Allow public upload to party-photos"
    ON storage.objects FOR INSERT
    WITH CHECK (bucket_id = 'party-photos');

CREATE POLICY "Allow public read from party-photos"
    ON storage.objects FOR SELECT
    USING (bucket_id = 'party-photos');

CREATE POLICY "Allow public delete from party-photos"
    ON storage.objects FOR DELETE
    USING (bucket_id = 'party-photos');
```

### Step 4: Enable Realtime

1. Go to **Database > Replication** in the Supabase dashboard
2. Enable Realtime for the `photos` table
3. This allows the display screen to receive live updates when new photos are uploaded

### Step 5: Configure Credentials

Edit `supabase-config.js` with your project details:

```javascript
const SUPABASE_CONFIG = {
    url: 'https://YOUR_PROJECT_ID.supabase.co',
    anonKey: 'YOUR_ANON_KEY',
    bucketName: 'party-photos',
};
```

Find your URL and anon key in: **Supabase Dashboard > Project Settings > API**.

### Step 6: Install & Run

```bash
npm install
node server.js
```

Server starts on port 3000 (configurable via `PORT` env variable).

### Step 7: HTTPS Access (Required for Mobile Camera)

Mobile browsers require HTTPS for camera access. Use [Cloudflare Tunnel](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/):

```bash
cloudflared tunnel --url http://localhost:3000
```

This gives you a public HTTPS URL like `https://random-name.trycloudflare.com`. Share this URL or generate a QR code from the admin panel.

## Pages

| Page | URL | Purpose |
|------|-----|---------|
| Guest Booth | `/index.html` | Take photos, tag colleagues, upload |
| Display | `/display.html` | Full-screen photo slideshow for TV/projector |
| Admin | `/admin.html` | Manage employees, photos, settings, QR codes |
| Lottery | `/lottery.html` | Prize drawing for eligible participants |

## Settings (via Admin Panel)

| Setting | Key | Default | Description |
|---------|-----|---------|-------------|
| Display Time | `display_time` | 5 | Minutes photos stay on the display screen |
| Required Photos | `required_photos` | 2 | Minimum photos for lottery eligibility |
| Allow Same Team | `allow_same_team` | no | Whether guests can tag people from their own team |
| QR Code URL | `qr_code_url` | — | URL for the QR code shown on display screen |
| Booth URL | `booth_url` | — | Guest booth URL (shown on display) |

## Customization Guide

### Changing the Theme

All pages use CSS custom properties. Edit the `:root` block in any HTML file:

```css
:root {
    --pixel-blue: #4a90d9;      /* Primary color */
    --pixel-light-blue: #87ceeb; /* Accent light */
    --pixel-dark-blue: #1a3a5c;  /* Dark backgrounds */
    --pixel-white: #f0f8ff;      /* Light text/backgrounds */
    --pixel-gold: #ffd700;       /* Highlights, stars */
    --pixel-red: #e74c3c;        /* Alerts, errors */
    --pixel-green: #27ae60;      /* Success states */
    --pixel-purple: #9b59b6;     /* Secondary accent */
    --pixel-pink: #ff69b4;       /* Decorative accent */
}
```

To switch away from the pixel art style:
1. Replace `Press Start 2P` and `VT323` Google Fonts with your preferred fonts
2. Remove `image-rendering: pixelated` from the global `*` selector
3. Update pixel-style `box-shadow` borders to regular CSS borders

### Changing Event Branding

Search and replace across HTML files:
- Page titles (e.g., "Winter Party Photo Booth")
- Seasonal emoji and themed text
- Background animations (snowfall CSS in `index.html`)

### Photo Frames

In `index.html`, frames are CSS classes selected via buttons:

```css
.frame-custom {
    border: 20px solid #yourcolor;
    border-image: url('your-border.png') 20 fill;
}
```

Add a corresponding selector button in the frame picker section.

### Employee Management

**Via Admin Panel** (recommended):
1. Open `/admin.html`
2. Go to "Employees" tab
3. Add manually or import CSV

**CSV Format:**
```csv
id,name,team,avatar
1,"John Doe","Engineering","👨‍💻"
2,"Jane Smith","Design","👩‍🎨"
```

### Custom Pixel Art Avatars (Optional)

The app supports per-employee pixel art avatar sprites:

1. Create sprite images named `{Name}_sprite.png`
2. Organize by team in `assets/pixel_art_no_bg/{TeamName}/`
3. Create a `new-data.txt` file with employee data (format: `{index} {team} {code} {name}`)
4. Run `node utils/generate_avatar_map.js` to generate `avatar_map.js`

The generator supports Cyrillic-to-Latin transliteration. For other scripts, modify the transliteration map in `utils/generate_avatar_map.js`.

### Server Configuration

The server (`server.js`) is a stateless Socket.io relay — all data lives in Supabase. The server broadcasts these events:

| Client sends | Server broadcasts | Purpose |
|-------------|-------------------|---------|
| `new-photo` | `photo-added` | New photo uploaded |
| `delete-photo` | `photo-deleted` | Photo removed |
| `update-settings` | `settings-updated` | Settings changed |
| `reset-event` | `event-reset` | Event data cleared |
| `factory-reset` | `event-reset` | Full reset |

**Config options in `server.js`:**
- Port: `PORT` env variable (default: 3000)
- Max upload size: `maxHttpBufferSize` (default: 10 MB)
- Ping timeout: `pingTimeout` (default: 60s)

## Event Day Checklist

### Before the Event
- [ ] Create Supabase project and run the SQL setup
- [ ] Configure `supabase-config.js` with your credentials
- [ ] `npm install && node server.js`
- [ ] Start Cloudflare Tunnel for HTTPS
- [ ] Upload employee list via admin panel
- [ ] (Optional) Prepare pixel art avatars
- [ ] Generate QR code from admin panel (or use any QR generator with your URL)
- [ ] Test camera on various phones
- [ ] Set up display screen (TV/projector) with `/display.html` in fullscreen

### During the Event
- [ ] Guide guests to scan QR code
- [ ] Monitor admin panel for issues
- [ ] Moderate photos if needed

### Display Screen Controls
- Press `F` — Toggle fullscreen
- Press `C` — Clear all displayed photos

## Troubleshooting

| Problem | Solution |
|---------|----------|
| Camera not working | HTTPS required — use Cloudflare Tunnel. Check browser permissions. |
| Photos not appearing on display | Check Supabase connection in browser console. Verify Socket.io connection. |
| Display performance issues | Reduce `maxPhotosOnScreen` in `display.html`. |
| Supabase 401 errors | Check that `supabase-config.js` has correct URL and anon key. |
| RLS policy errors | Ensure the RLS policies from setup SQL are applied. |

## License

MIT
