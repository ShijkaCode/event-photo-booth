// Supabase Client Library for Photo Booth
// Handles all database and storage operations

class PhotoBoothSupabase {
    constructor() {
        this.url = SUPABASE_CONFIG.url;
        this.anonKey = SUPABASE_CONFIG.anonKey;
        this.bucketName = SUPABASE_CONFIG.bucketName;
        this.headers = {
            'apikey': this.anonKey,
            'Authorization': `Bearer ${this.anonKey}`,
            'Content-Type': 'application/json',
            'Prefer': 'return=representation'
        };
        this.realtimeChannel = null;
    }

    // ==================== EMPLOYEES ====================

    async getEmployees() {
        const res = await fetch(`${this.url}/rest/v1/employees?order=department,name`, {
            headers: this.headers
        });
        if (!res.ok) throw new Error('Failed to fetch employees');
        return res.json();
    }

    async getEmployeeById(id) {
        const res = await fetch(`${this.url}/rest/v1/employees?id=eq.${id}`, {
            headers: this.headers
        });
        if (!res.ok) throw new Error('Failed to fetch employee');
        const data = await res.json();
        return data[0] || null;
    }

    async addEmployee(employee) {
        const res = await fetch(`${this.url}/rest/v1/employees`, {
            method: 'POST',
            headers: this.headers,
            body: JSON.stringify(employee)
        });
        if (!res.ok) throw new Error('Failed to add employee');
        return res.json();
    }

    async addEmployeesBulk(employees) {
        const res = await fetch(`${this.url}/rest/v1/employees`, {
            method: 'POST',
            headers: this.headers,
            body: JSON.stringify(employees)
        });
        if (!res.ok) throw new Error('Failed to add employees');
        return res.json();
    }

    async updateEmployee(id, updates) {
        const res = await fetch(`${this.url}/rest/v1/employees?id=eq.${id}`, {
            method: 'PATCH',
            headers: this.headers,
            body: JSON.stringify(updates)
        });
        if (!res.ok) throw new Error('Failed to update employee');
        return res.json();
    }

    async deleteEmployee(id) {
        const res = await fetch(`${this.url}/rest/v1/employees?id=eq.${id}`, {
            method: 'DELETE',
            headers: this.headers
        });
        if (!res.ok) throw new Error('Failed to delete employee');
        return true;
    }

    async deleteAllEmployees() {
        const res = await fetch(`${this.url}/rest/v1/employees?id=neq.placeholder`, {
            method: 'DELETE',
            headers: this.headers
        });
        if (!res.ok) throw new Error('Failed to delete employees');
        return true;
    }

    // ==================== PHOTOS ====================

    async uploadPhotoToStorage(imageBlob, filename) {
        const uploadHeaders = {
            'apikey': this.anonKey,
            'Authorization': `Bearer ${this.anonKey}`,
            'Content-Type': imageBlob.type || 'image/jpeg'
        };

        const res = await fetch(
            `${this.url}/storage/v1/object/${this.bucketName}/${filename}`,
            {
                method: 'POST',
                headers: uploadHeaders,
                body: imageBlob
            }
        );

        if (!res.ok) {
            const error = await res.text();
            throw new Error(`Failed to upload photo: ${error}`);
        }

        // Return public URL
        return `${this.url}/storage/v1/object/public/${this.bucketName}/${filename}`;
    }

    async savePhotoMetadata(photoData) {
        // Get next queue position
        const queueRes = await fetch(
            `${this.url}/rest/v1/photos?select=queue_position&order=queue_position.desc&limit=1`,
            { headers: this.headers }
        );
        const queueData = await queueRes.json();
        const nextPosition = (queueData[0]?.queue_position || 0) + 1;

        const photo = {
            photographer_id: photoData.photographer.id,
            photographer_name: photoData.photographer.name,
            photographer_department: photoData.photographer.department,
            photographer_avatar: photoData.photographer.avatar || '👤',
            image_path: photoData.imagePath,
            tagged_employees: JSON.stringify(photoData.taggedEmployees),
            display_status: 'queued',
            queue_position: nextPosition
        };

        const res = await fetch(`${this.url}/rest/v1/photos`, {
            method: 'POST',
            headers: this.headers,
            body: JSON.stringify(photo)
        });

        if (!res.ok) throw new Error('Failed to save photo metadata');
        return res.json();
    }

    async getPhotos(status = null) {
        let url = `${this.url}/rest/v1/photos?order=created_at.desc`;
        if (status) {
            url += `&display_status=eq.${status}`;
        }
        const res = await fetch(url, { headers: this.headers });
        if (!res.ok) throw new Error('Failed to fetch photos');
        const photos = await res.json();

        // Parse tagged_employees JSON
        return photos.map(p => ({
            ...p,
            tagged_employees: typeof p.tagged_employees === 'string'
                ? JSON.parse(p.tagged_employees)
                : p.tagged_employees
        }));
    }

    async getQueuedPhotos() {
        const res = await fetch(
            `${this.url}/rest/v1/photos?display_status=eq.queued&order=queue_position.asc`,
            { headers: this.headers }
        );
        if (!res.ok) throw new Error('Failed to fetch queued photos');
        const photos = await res.json();
        return photos.map(p => ({
            ...p,
            tagged_employees: typeof p.tagged_employees === 'string'
                ? JSON.parse(p.tagged_employees)
                : p.tagged_employees
        }));
    }

    async updatePhotoStatus(photoId, status) {
        const updates = { display_status: status };
        if (status === 'displaying') {
            updates.displayed_at = new Date().toISOString();
        }

        const res = await fetch(`${this.url}/rest/v1/photos?id=eq.${photoId}`, {
            method: 'PATCH',
            headers: this.headers,
            body: JSON.stringify(updates)
        });
        if (!res.ok) throw new Error('Failed to update photo status');
        return res.json();
    }

    async deletePhoto(photoId) {
        // First get the photo to get the image path
        const photoRes = await fetch(`${this.url}/rest/v1/photos?id=eq.${photoId}`, {
            headers: this.headers
        });
        const photos = await photoRes.json();

        if (photos[0]?.image_path) {
            // Extract filename from URL and delete from storage
            const urlParts = photos[0].image_path.split('/');
            const filename = urlParts[urlParts.length - 1];

            await fetch(`${this.url}/storage/v1/object/${this.bucketName}/${filename}`, {
                method: 'DELETE',
                headers: this.headers
            });
        }

        // Delete metadata
        const res = await fetch(`${this.url}/rest/v1/photos?id=eq.${photoId}`, {
            method: 'DELETE',
            headers: this.headers
        });
        if (!res.ok) throw new Error('Failed to delete photo');
        return true;
    }

    async deleteAllPhotos() {
        // Get all photos to delete from storage
        const photos = await this.getPhotos();

        // Delete from storage
        for (const photo of photos) {
            if (photo.image_path) {
                const urlParts = photo.image_path.split('/');
                const filename = urlParts[urlParts.length - 1];
                await fetch(`${this.url}/storage/v1/object/${this.bucketName}/${filename}`, {
                    method: 'DELETE',
                    headers: this.headers
                }).catch(() => {}); // Ignore storage errors
            }
        }

        // Delete all metadata
        const res = await fetch(`${this.url}/rest/v1/photos?id=neq.placeholder`, {
            method: 'DELETE',
            headers: this.headers
        });
        if (!res.ok) throw new Error('Failed to delete photos');
        return true;
    }

    async getPhotoCount() {
        const res = await fetch(
            `${this.url}/rest/v1/photos?select=id`,
            { headers: { ...this.headers, 'Prefer': 'count=exact' } }
        );
        const count = res.headers.get('content-range')?.split('/')[1] || '0';
        return parseInt(count);
    }

    async getPhotosByPhotographer(photographerId) {
        const res = await fetch(
            `${this.url}/rest/v1/photos?photographer_id=eq.${photographerId}&order=created_at.desc`,
            { headers: this.headers }
        );
        if (!res.ok) throw new Error('Failed to fetch photographer photos');
        const photos = await res.json();
        return photos.map(p => ({
            ...p,
            tagged_employees: typeof p.tagged_employees === 'string'
                ? JSON.parse(p.tagged_employees)
                : p.tagged_employees
        }));
    }

    // ==================== LEADERBOARD ====================

    async getLeaderboard() {
        const photos = await this.getPhotos();
        const leaderboard = {};

        photos.forEach(photo => {
            const name = photo.photographer_name;
            const id = photo.photographer_id;
            if (!leaderboard[id]) {
                leaderboard[id] = {
                    id,
                    name,
                    department: photo.photographer_department,
                    avatar: photo.photographer_avatar,
                    count: 0
                };
            }
            leaderboard[id].count++;
        });

        // Convert to array and sort by count
        return Object.values(leaderboard).sort((a, b) => b.count - a.count);
    }

    async getEligibleParticipants(requiredPhotos = 2) {
        const leaderboard = await this.getLeaderboard();
        return leaderboard.filter(p => p.count >= requiredPhotos);
    }

    // ==================== SETTINGS ====================

    async getSettings() {
        const res = await fetch(`${this.url}/rest/v1/settings`, {
            headers: this.headers
        });
        if (!res.ok) throw new Error('Failed to fetch settings');
        const rows = await res.json();

        const settings = {};
        rows.forEach(row => {
            // Handle both JSON and plain values
            let value = row.value;
            if (typeof value === 'string') {
                try {
                    value = JSON.parse(value);
                } catch (e) {
                    // Keep as string if not valid JSON
                }
            }
            settings[row.key] = value;
        });
        return settings;
    }

    async updateSetting(key, value) {
        const res = await fetch(`${this.url}/rest/v1/settings?key=eq.${key}`, {
            method: 'PATCH',
            headers: this.headers,
            body: JSON.stringify({ value: JSON.stringify(value), updated_at: new Date().toISOString() })
        });
        if (!res.ok) throw new Error('Failed to update setting');
        return true;
    }

    // ==================== REALTIME ====================

    subscribeToPhotos(onInsert, onUpdate, onDelete) {
        // Using Supabase Realtime via WebSocket
        const wsUrl = this.url.replace('https://', 'wss://') + '/realtime/v1/websocket?apikey=' + this.anonKey + '&vsn=1.0.0';

        const ws = new WebSocket(wsUrl);

        ws.onopen = () => {
            console.log('Realtime connected');

            // Join the photos channel
            const joinMsg = {
                topic: 'realtime:public:photos',
                event: 'phx_join',
                payload: {
                    config: {
                        broadcast: { self: true },
                        presence: { key: '' },
                        postgres_changes: [
                            { event: 'INSERT', schema: 'public', table: 'photos' },
                            { event: 'UPDATE', schema: 'public', table: 'photos' },
                            { event: 'DELETE', schema: 'public', table: 'photos' }
                        ]
                    }
                },
                ref: '1'
            };
            ws.send(JSON.stringify(joinMsg));

            // Keep alive
            setInterval(() => {
                ws.send(JSON.stringify({ topic: 'phoenix', event: 'heartbeat', payload: {}, ref: Date.now().toString() }));
            }, 30000);
        };

        ws.onmessage = (event) => {
            const msg = JSON.parse(event.data);

            if (msg.event === 'postgres_changes') {
                const { eventType, new: newRecord, old: oldRecord } = msg.payload.data;

                if (eventType === 'INSERT' && onInsert) {
                    const photo = {
                        ...newRecord,
                        tagged_employees: typeof newRecord.tagged_employees === 'string'
                            ? JSON.parse(newRecord.tagged_employees)
                            : newRecord.tagged_employees
                    };
                    onInsert(photo);
                } else if (eventType === 'UPDATE' && onUpdate) {
                    const photo = {
                        ...newRecord,
                        tagged_employees: typeof newRecord.tagged_employees === 'string'
                            ? JSON.parse(newRecord.tagged_employees)
                            : newRecord.tagged_employees
                    };
                    onUpdate(photo);
                } else if (eventType === 'DELETE' && onDelete) {
                    onDelete(oldRecord);
                }
            }
        };

        ws.onerror = (error) => {
            console.error('Realtime error:', error);
        };

        ws.onclose = () => {
            console.log('Realtime disconnected, reconnecting in 3s...');
            setTimeout(() => this.subscribeToPhotos(onInsert, onUpdate, onDelete), 3000);
        };

        this.realtimeChannel = ws;
        return ws;
    }

    unsubscribe() {
        if (this.realtimeChannel) {
            this.realtimeChannel.close();
            this.realtimeChannel = null;
        }
    }

    // ==================== UTILITIES ====================

    // Convert base64 to Blob for upload
    base64ToBlob(base64Data) {
        const parts = base64Data.split(',');
        const mime = parts[0].match(/:(.*?);/)[1];
        const bstr = atob(parts[1]);
        let n = bstr.length;
        const u8arr = new Uint8Array(n);
        while (n--) {
            u8arr[n] = bstr.charCodeAt(n);
        }
        return new Blob([u8arr], { type: mime });
    }

    // Generate unique filename
    generateFilename(photographerId) {
        const timestamp = Date.now();
        const random = Math.random().toString(36).substring(2, 8);
        return `${photographerId}_${timestamp}_${random}.jpg`;
    }

    // Compress image before upload (for performance)
    async compressImage(base64Data, maxWidth = 1200, quality = 0.8) {
        return new Promise((resolve) => {
            const img = new Image();
            img.onload = () => {
                const canvas = document.createElement('canvas');
                let width = img.width;
                let height = img.height;

                if (width > maxWidth) {
                    height = (height * maxWidth) / width;
                    width = maxWidth;
                }

                canvas.width = width;
                canvas.height = height;

                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, width, height);

                resolve(canvas.toDataURL('image/jpeg', quality));
            };
            img.src = base64Data;
        });
    }
}

// Global instance
const supabaseClient = new PhotoBoothSupabase();
