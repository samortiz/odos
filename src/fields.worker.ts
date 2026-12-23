// The fields worker: parses a compiled map and builds its fields (mapdata.ts buildFields) off
// the main thread, for the map builder (mapbuild.ts).
//
// Message in:  { id, text }  a compiled map's JSON; or, for a floor of the sewers, what to make it from
//              ({ sewer: { seed, level, kit } }: sewerrun.ts, text), and it is made here (sewers.ts)
// Message out: { id, data, fields } with the fields' arrays transferred, not copied, or
//              { id, error } when it could not be read.

import { type CompiledMap, type Fields, buildFields } from "./mapdata";
import { type SewerKit, generate } from "./sewers";

self.onmessage = (e: MessageEvent<{ id: string; text: string }>) => {
  const { id, text } = e.data;
  const post = (self as unknown as Worker).postMessage.bind(self);
  let data: CompiledMap;
  let fields: Fields;
  try {
    const read = JSON.parse(text) as CompiledMap | { sewer: { seed: number; level: number; kit: SewerKit } };
    data = "props" in read ? read : generate(read.sewer.seed, read.sewer.level, read.sewer.kit);
    fields = buildFields(data);
  } catch (err) {
    post({ id, error: String(err) });
    return;
  }
  const buffers = new Set<ArrayBuffer>();
  for (const v of Object.values(fields)) if (ArrayBuffer.isView(v)) buffers.add(v.buffer as ArrayBuffer);
  post({ id, data, fields }, [...buffers]);
};
