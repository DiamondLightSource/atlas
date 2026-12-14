import { useEffect, useState } from "react";

export interface Volume {
  volumeData: Uint8Array;
  volumeShape: [number, number, number];
}

/** Loads the test volume; nothing serves a real reconstruction yet */
async function loadTestVolume(): Promise<Volume> {
  const [metaRes, rawRes] = await Promise.all([
    fetch("/test-data/volume.json"),
    fetch("/test-data/volume.raw"),
  ]);
  const meta = (await metaRes.json()) as {
    shape: [number, number, number];
  };
  const buffer = await rawRes.arrayBuffer();
  return { volumeData: new Uint8Array(buffer), volumeShape: meta.shape };
}

/**
 * The reconstructed volume to show, null while it loads. For now always the
 * test volume: switch this to the reconstruction workflow's output when there
 * is one.
 */
export function useReconstructionVolume(): Volume | null {
  const [volume, setVolume] = useState<Volume | null>(null);
  useEffect(() => {
    let cancelled = false;
    void loadTestVolume().then(v => {
      if (!cancelled) setVolume(v);
    });
    return () => {
      cancelled = true;
    };
  }, []);
  return volume;
}
