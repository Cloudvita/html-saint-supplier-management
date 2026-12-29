// api/trade-tariffs.js
// Queries U.S. Census International Trade API for realized effective duty rates.
// Optional: set CENSUS_API_KEY in Vercel Environment Variables to avoid rate limits.

const INDUSTRY_HS_PREFIX = {
  "Information Technology": "8471",
  "Manufacturing": "8481",
  "Retail": "62",
  "Industrial Engineering": "8483",
  "Supply chain": "3923",
  "Port Based Industry": "7318",
  "Others": "84",
};

const COUNTRY_TO_CTY = {
  CN: "5700", MX: "2010", CA: "1220", DE: "4280", JP: "5880",
  KR: "5800", TW: "5830", VN: "5520", IN: "5330", GB: "4120", IT: "4759",
};

module.exports = async function handler(req, res) {
  const { country = "", industry = "", hs = "", time = "" } = req.query || {};
  const hsFilter = String(hs || INDUSTRY_HS_PREFIX[industry] || "").trim();
  const ctyCode = COUNTRY_TO_CTY[String(country).toUpperCase()] || "";

  const params = new URLSearchParams({
    get: "I_COMMODITY,I_COMMODITY_LDESC,CTY_CODE,CTY_NAME,GEN_VAL_MO,CAL_DUT_MO",
    SUMMARY_LVL2: "HSCYCSDTRP", // prevents double-counting country groups
    COMM_LVL: hsFilter.length >= 4 ? "HS4" : "HS2",
  });
  if (time) params.set("time", String(time));
  if (ctyCode) params.set("CTY_CODE", ctyCode);
  if (hsFilter) params.set("I_COMMODITY", `${hsFilter}*`);
  if (process.env.CENSUS_API_KEY) params.set("key", process.env.CENSUS_API_KEY);

  try {
    const url = `https://api.census.gov/data/timeseries/intltrade/imports/hs?${params.toString()}`;
    const upstream = await fetch(url, { headers: { Accept: "application/json" } });
    if (!upstream.ok) {
      return res.status(502).json({ error: `Census API returned ${upstream.status}` });
    }
    const raw = await upstream.json();
    const [headers, ...rows] = Array.isArray(raw) ? raw : [[]];
    const idx = (k) => headers.indexOf(k);

    const results = rows
      .map((r) => {
        const importVal = Number(r[idx("GEN_VAL_MO")]) || 0;
        const dutyPaid = Number(r[idx("CAL_DUT_MO")]) || 0;
        const effRate = importVal > 0 ? Number(((dutyPaid / importVal) * 100).toFixed(2)) : 0;
        return {
          hsCode: r[idx("I_COMMODITY")] || "",
          description: r[idx("I_COMMODITY_LDESC")] || "",
          countryCode: r[idx("CTY_CODE")] || "",
          countryName: r[idx("CTY_NAME")] || "",
          importValueUsd: importVal,
          dutyPaidUsd: dutyPaid,
          effectiveRatePct: effRate,
        };
      })
      .filter((r) => r.importValueUsd > 0)
      .slice(0, 40);

    res.setHeader("Cache-Control", "s-maxage=86400, stale-while-revalidate=3600");
    return res.status(200).json({ count: results.length, results });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Failed to reach Census API" });
  }
};

