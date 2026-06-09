// Supabase Configuration
const SUPABASE_URL = 'https://edgmdgzwbicaxtrkmhip.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVkZ21kZ3p3YmljYXh0cmttaGlwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODA5ODIxNzQsImV4cCI6MjA5NjU1ODE3NH0.kD32oZ0tLGqVdeorasQgS8QsdW-DB2HBl2DxTRpPgBQ';

const { createClient } = supabase;
const db = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

window.db = db;
