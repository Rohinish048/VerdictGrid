import dns from 'dns';
import mongoose from 'mongoose';
import dotenv from 'dotenv';

dotenv.config();

// Optional override for local ISPs that block MongoDB Atlas SRV lookups.
// Set FORCE_PUBLIC_DNS=true in .env if needed locally; leave unset on cloud hosts.
if (process.env.FORCE_PUBLIC_DNS === 'true') {
  dns.setServers(['8.8.8.8', '1.1.1.1']);
}

let isConnected = false;

mongoose.connection.on('connected', () => {
  isConnected = true;
});

mongoose.connection.on('disconnected', () => {
  isConnected = false;
  console.warn('⚠️  MongoDB Atlas disconnected.');
});

mongoose.connection.on('reconnected', () => {
  isConnected = true;
  console.log('✅ MongoDB Atlas reconnected.');
});

export function getDBStatus() {
  return isConnected && mongoose.connection.readyState === 1;
}

export async function connectDB() {
  const uri = process.env.MONGODB_URI;

  if (!uri || uri.includes('your_atlas_connection_string') || uri.trim() === '') {
    console.warn('⚠️  MONGODB_URI not configured. Running in memory-only mode.');
    return false;
  }

  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 8000,   // fail fast — don't hang 30s
      socketTimeoutMS: 15000,
      connectTimeoutMS: 8000,
      family: 4,                         // force IPv4, avoids some DNS SRV issues
    });
    isConnected = mongoose.connection.readyState === 1;
    console.log(`✅ MongoDB Atlas Connected: ${mongoose.connection.host}`);
    return true;
  } catch (error) {
    isConnected = false;
    const msg = error.message || '';

    if (msg.includes('ECONNREFUSED') || msg.includes('querySrv')) {
      console.error('❌ MongoDB DNS/Network Error — possible causes:');
      console.error('   1. Atlas cluster is PAUSED → go to atlas.mongodb.com and resume it');
      console.error('   2. Your IP is not whitelisted → Atlas > Network Access > Add IP (0.0.0.0/0 for dev)');
      console.error('   3. Corporate firewall blocking outbound port 27017 / SRV DNS (try FORCE_PUBLIC_DNS=true locally)');
    } else if (msg.includes('Authentication failed') || msg.includes('SCRAM')) {
      console.error('❌ MongoDB Auth Error — check username/password in .env MONGODB_URI');
    } else {
      console.error('❌ MongoDB Connection Error:', msg);
    }

    console.warn('⚠️  Continuing in memory-only mode — data will not persist between restarts.');
    return false;
  }
}