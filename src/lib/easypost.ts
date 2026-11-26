import EasyPost from "@easypost/api";

// Same singleton pattern as src/lib/prisma.ts. `EASYPOST_API_KEY` is the account's Test API Key
// (starts "EZTK...") while testing — every EasyPost account includes one by default, no separate
// developer account needed. Swap to the Production key (starts "EZAK...") to go live.
//
// `EasyPost` (the default export) is a namespace, not a usable type on its own — TypeScript
// rejects `: EasyPost` as a type annotation. `ReturnType<typeof createEasyPostClient>` gets the
// real instance type without ever needing to reference the namespace as a type.
function createEasyPostClient() {
  return new EasyPost(process.env.EASYPOST_API_KEY!);
}

const globalForEasyPost = globalThis as unknown as { easypost?: ReturnType<typeof createEasyPostClient> };

export const easypost = globalForEasyPost.easypost ?? createEasyPostClient();

if (process.env.NODE_ENV !== "production") globalForEasyPost.easypost = easypost;
