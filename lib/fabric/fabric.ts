// Lazy, client-only loader for fabric.js so it stays out of the server bundle.
type FabricModule = typeof import("fabric");

let cached: FabricModule | null = null;
let loading: Promise<FabricModule> | null = null;

export async function getFabric(): Promise<FabricModule> {
  if (cached) return cached;
  if (!loading) {
    loading = import("fabric").then((mod) => {
      // Fabric v6+ defaults object origin to center; we position everything by
      // its top-left corner, so restore that as the default.
      try {
        const anyMod = mod as unknown as {
          FabricObject: { ownDefaults: { originX: string; originY: string } };
        };
        anyMod.FabricObject.ownDefaults.originX = "left";
        anyMod.FabricObject.ownDefaults.originY = "top";
      } catch {
        /* ignore — explicit origins are also set on created objects */
      }
      cached = mod;
      return mod;
    });
  }
  return loading;
}
