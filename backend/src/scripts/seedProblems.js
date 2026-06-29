require("dotenv").config({ path: require("path").resolve(__dirname, "../../../.env") });
const mongoose = require("mongoose");
const axios = require("axios");
const Problem = require("../models/Problem");
const connectDB = require("../config/db");

async function seedProblems() {
  try {

    await connectDB();
    console.log("Database connected. Fetching problems from Codeforces...");

    const response = await axios.get("https://codeforces.com/api/problemset.problems");
    if (response.data.status !== "OK") {
      throw new Error("Failed to fetch problems from Codeforces API");
    }

    const { problems } = response.data.result;
    console.log(`Fetched ${problems.length} problems from Codeforces. Syncing database...`);

    let upsertCount = 0;
    const batchSize = 1000;
    let bulkOps = [];

    for (let i = 0; i < problems.length; i++) {
      const p = problems[i];
      if (!p.contestId || !p.index) continue;

      const problemId = `${p.contestId}${p.index}`;

      bulkOps.push({
        updateOne: {
          filter: { problemId },
          update: {
            $set: {
              problemId,
              title: p.name,
              rating: p.rating || null,
              tags: p.tags || [],
            },
          },
          upsert: true,
        },
      });

      if (bulkOps.length >= batchSize) {
        await Problem.bulkWrite(bulkOps);
        upsertCount += bulkOps.length;
        console.log(`Synced ${upsertCount}/${problems.length} problems...`);
        bulkOps = [];
      }
    }

    if (bulkOps.length > 0) {
      await Problem.bulkWrite(bulkOps);
      upsertCount += bulkOps.length;
    }

    console.log(`Successfully seeded ${upsertCount} problems into MongoDB.`);
    process.exit(0);
  } catch (error) {
    console.error("Error during seeding:", error);
    process.exit(1);
  }
}

seedProblems();
