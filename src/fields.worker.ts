// The fields worker: parses a compiled map and builds its fields (mapdata.ts buildFields) off
// the main thread, for the map builder (mapbuild.ts).
//
// Message in:  { id, text }  a compiled map's JSON
// Message out: { id, data, fields } with the fields' arrays transferred, not copied, or
//              { id, error } when it could not be read.

import { type CompiledMap, type Fields, buildFields } from "./mapdata";

self.onmessage = (e: MessageEvent<{ id: string; text: string }>) => {
  const { id, text } = e.data;
  const post = (self as unknown as Worker).postMessage.bind(self);
  let data: CompiledMap;
  let fields: Fields;
  try {
    data = JSON.parse(text) as CompiledMap;
    fields = buildFields(data);
  } catch (err) {
    post({ id, error: String(err) });
    return;
  }
  const buffers = new Set<ArrayBuffer>();
  for (const v of Object.values(fields)) if (ArrayBuffer.isView(v)) buffers.add(v.buffer as ArrayBuffer);
  post({ id, data, fields }, [...buffers]);
};
