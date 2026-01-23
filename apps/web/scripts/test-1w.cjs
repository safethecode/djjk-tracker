"use strict";
const fs = require("node:fs");
const path = require("node:path");

const envPath = path.join(__dirname, "..", ".env.local");
const envContent = fs.readFileSync(envPath, "utf8");
const envLines = envContent.split("\n");
for (const line of envLines) {
  const [key, ...valueParts] = line.split("=");
  if (key && valueParts.length > 0) {
    process.env[key.trim()] = valueParts.join("=").trim();
  }
}

const NAVER_CLIENT_ID = process.env.NAVER_CLIENT_ID;
const NAVER_CLIENT_SECRET = process.env.NAVER_CLIENT_SECRET;

function formatDate(date) {
  return date.toISOString().split("T")[0];
}

async function test1W() {
  const keywords = ["두바이 초콜릿", "두쫀쿠"];
  const periodDays = 7;

  const endDate = new Date();
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - periodDays);

  console.log("Requesting 1W data:");
  console.log("  startDate:", formatDate(startDate));
  console.log("  endDate:", formatDate(endDate));
  console.log("  today:", formatDate(new Date()));

  const response = await fetch("https://openapi.naver.com/v1/datalab/search", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Naver-Client-Id": NAVER_CLIENT_ID,
      "X-Naver-Client-Secret": NAVER_CLIENT_SECRET,
    },
    body: JSON.stringify({
      startDate: formatDate(startDate),
      endDate: formatDate(endDate),
      timeUnit: "date",
      keywordGroups: keywords.map((keyword) => ({
        groupName: keyword,
        keywords: [keyword],
      })),
    }),
  });

  const data = await response.json();

  console.log("\nAPI Response:");
  for (const result of data.results) {
    console.log(`\n${result.title}:`);
    for (const d of result.data) {
      console.log(`  ${d.period}: ${d.ratio}`);
    }
    const lastDate = result.data.at(-1)?.period;
    console.log(`  Last date in response: ${lastDate}`);
  }
}

test1W().catch(console.error);
