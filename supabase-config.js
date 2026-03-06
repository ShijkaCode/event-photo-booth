// Supabase Configuration for Photo Booth
// Replace these values with your own Supabase project credentials
// Find them in: Supabase Dashboard > Project Settings > API

const SUPABASE_CONFIG = {
    url: 'https://YOUR_PROJECT_ID.supabase.co',
    anonKey: 'YOUR_ANON_KEY',
    bucketName: 'party-photos',

    // Helper to get storage URL for photos
    getPhotoUrl: function(path) {
        return `${this.url}/storage/v1/object/public/${this.bucketName}/${path}`;
    }
};

// For Node.js (server-side)
if (typeof module !== 'undefined' && module.exports) {
    module.exports = SUPABASE_CONFIG;
}
