import { createClient } from '@supabase/supabase-js';
import { UTApi } from 'uploadthing/server';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.join(process.cwd(), '.env.local') });

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

const utapi = new UTApi({ apiKey: process.env.UPLOADTHING_SECRET! });

function extractKey(urlStr) {
  if (!urlStr || typeof urlStr !== 'string') return null;
  if (!urlStr.includes('utfs.io/f/')) return null;
  return urlStr.split('/').pop() || null;
}

async function main() {
  console.log('Fetching active files from NEBULA Database...');

  const activeKeys = new Set();

  // 1. Projects
  const { data: projects } = await supabase.from('projects').select('image_url');
  projects?.forEach(p => {
    const key = extractKey(p.image_url);
    if (key) activeKeys.add(key);
  });

  // 2. Opinions
  const { data: opinions } = await supabase.from('opinions').select('image_urls');
  opinions?.forEach(o => {
    if (o.image_urls && Array.isArray(o.image_urls)) {
      o.image_urls.forEach(url => {
        const key = extractKey(url);
        if (key) activeKeys.add(key);
      });
    }
  });

  // 3. Users (avatars)
  const { data: users } = await supabase.from('users').select('avatar_url');
  users?.forEach(u => {
    const key = extractKey(u.avatar_url);
    if (key) activeKeys.add(key);
  });

  // 4. Messages (attachments)
  const { data: messages } = await supabase.from('messages').select('attachment_url');
  messages?.forEach(m => {
    const key = extractKey(m.attachment_url);
    if (key) activeKeys.add(key);
  });

  console.log(`Found ${activeKeys.size} active UploadThing keys in NEBULA database.`);

  console.log('Fetching all files from UploadThing...');
  
  let allUploadedFiles = [];
  let hasMore = true;
  let offset = 0;

  while (hasMore) {
    try {
        const response = await utapi.listFiles({ limit: 1000, offset: offset });
        if (response.files && response.files.length > 0) {
            allUploadedFiles.push(...response.files);
            offset += response.files.length;
            if (response.files.length < 1000) {
                hasMore = false;
            }
        } else {
            hasMore = false;
        }
    } catch (err) {
        console.error('Error fetching listFiles (you might not have permission or limit reached)', err);
        hasMore = false;
        // Let's attempt to fetch with native fetch if UTApi fails
    }
  }

  // If UTApi listFiles throws due to version differences, fallback
  if (allUploadedFiles.length === 0) {
     console.log('Attempting native fetch for listFiles...');
     const res = await fetch('https://api.uploadthing.com/v6/listFiles', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'X-Uploadthing-Api-Key': process.env.UPLOADTHING_SECRET!
        },
        body: JSON.stringify({ limit: 1000 })
     });
     const data = await res.json();
     if (data.files) {
         allUploadedFiles = data.files;
     }
  }

  console.log(`Total files found in UploadThing: ${allUploadedFiles.length}`);

  const orphanedKeys = allUploadedFiles
    .map(f => f.key)
    .filter(key => !activeKeys.has(key));

  console.log(`Found ${orphanedKeys.length} orphaned files to delete.`);

  if (orphanedKeys.length > 0) {
    // Delete in chunks of 500
    const chunkSize = 500;
    for (let i = 0; i < orphanedKeys.length; i += chunkSize) {
      const chunk = orphanedKeys.slice(i, i + chunkSize);
      console.log(`Deleting chunk of ${chunk.length} files...`);
      try {
        const deleteRes = await utapi.deleteFiles(chunk);
        console.log(`Delete response:`, deleteRes);
      } catch (e) {
        console.error('Error deleting chunk:', e);
      }
    }
    console.log('Cleanup complete!');
  } else {
    console.log('No orphaned files to clean up.');
  }
}

main().catch(console.error);
