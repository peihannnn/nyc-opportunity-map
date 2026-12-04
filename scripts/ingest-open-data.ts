import { createDbClient } from "../lib/db/client";
import { ingestOpenData } from "../lib/intelligence/open-data-ingest";

async function main() {
  const { db, client } = createDbClient();
  try {
    for (const counts of await ingestOpenData(db)) {
      console.log(
        `${counts.source}: fetched=${counts.fetched} new=${counts.new} changed=${counts.changed} closed=${counts.closed}`,
      );
      if (counts.notConfirmedDeadlines !== undefined)
        console.log(
          `  Not confirmed deadlines=${counts.notConfirmedDeadlines}`,
        );
      if (counts.emptyPrerequisites !== undefined)
        console.log(
          `  empty prerequisites=${counts.emptyPrerequisites} unparseable cost=${counts.unparseableCost}`,
        );
      if (counts.ambiguous)
        console.log(`  ambiguous source keys=${counts.ambiguous}`);
    }
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error(
    error instanceof Error ? error.message : "Open Data ingestion failed.",
  );
  process.exitCode = 1;
});
