"use strict";
const fs = require("node:fs");
const path = require("node:path");
const { createClient } = require("@supabase/supabase-js");

const envPath = path.join(__dirname, "..", ".env.local");
const envContent = fs.readFileSync(envPath, "utf8");
const envLines = envContent.split("\n");
for (const line of envLines) {
  const [key, ...valueParts] = line.split("=");
  if (key && valueParts.length > 0) {
    process.env[key.trim()] = valueParts.join("=").trim();
  }
}

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function main() {
  const { data: cache } = await supabase
    .from("trends_cache")
    .select("keyword, period, created_at, expires_at")
    .order("created_at", { ascending: false })
    .limit(10);

  console.log("Recent cache entries:");
  for (const entry of cache || []) {
    console.log(
      `  ${entry.keyword} (${entry.period}): created ${entry.created_at}, expires ${entry.expires_at}`
    );
  }

  const { error } = await supabase
    .from("trends_cache")
    .delete()
    .in("period", ["1M", "1W"]);

  if (error) {
    console.log("Error clearing cache:", error.message);
  } else {
    console.log("\nCleared 1M and 1W cache");
  }
}

main().catch(console.error);
