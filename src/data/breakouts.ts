// Legacy ACDT breakout sub-calls (chat-only, manually registered).
// Deliberately separate from breakout series (BAL, ePBS, etc.) in protocolCalls —
// those are standalone call series; these only exist as sub-calls to their parent ACDT call.
//
// ACDT 087+ CL breakouts come from the PM pipeline instead: assets live alongside the
// parent call (`transcript_cl.vtt`, etc.) and config.json lists them under `breakouts`.

export type BreakoutKind = 'bal' | 'epbs' | 'el' | 'cl';

export interface Breakout {
  parentPath: string;   // e.g. 'acdt/078'
  kind: BreakoutKind;
  artifactDir: string;  // fetched as `/artifacts/${artifactDir}/chat.txt`
  videoUrl: string;
}

export const breakoutLabels: Record<BreakoutKind, string> = {
  bal: 'BAL',
  epbs: 'ePBS',
  el: 'EL',
  cl: 'CL',
};

/**
 * Bundled breakouts (ACDT 087+) split the CL room off into its own recording; the EL breakout
 * continues on the main stream. Calls that list a separate EL breakout don't fold it in.
 */
export const mainSessionIncludesElBreakout = (bundledKinds: readonly string[], allKinds: readonly string[]): boolean =>
  bundledKinds.length > 0 && !allKinds.includes('el');

export const breakouts: Breakout[] = [
  { parentPath: 'acdt/074', kind: 'bal',  artifactDir: 'acdt-breakouts/2026-03-16_074/bal',  videoUrl: 'https://youtu.be/dh2TXRCLAUs' },
  { parentPath: 'acdt/074', kind: 'epbs', artifactDir: 'acdt-breakouts/2026-03-16_074/epbs', videoUrl: 'https://youtu.be/1s4dm-zzEmM' },
  { parentPath: 'acdt/077', kind: 'bal',  artifactDir: 'acdt-breakouts/2026-04-13_077/bal',  videoUrl: 'https://youtu.be/al5FS-0biwA' },
  { parentPath: 'acdt/077', kind: 'epbs', artifactDir: 'acdt-breakouts/2026-04-13_077/epbs', videoUrl: 'https://youtu.be/-lHgAxinfIo' },
  { parentPath: 'acdt/078', kind: 'bal',  artifactDir: 'acdt-breakouts/2026-04-20_078/bal',  videoUrl: 'https://youtu.be/Cx0PSZkVtmM' },
  { parentPath: 'acdt/078', kind: 'epbs', artifactDir: 'acdt-breakouts/2026-04-20_078/epbs', videoUrl: 'https://youtu.be/BvLC4AE3cyY' },
  { parentPath: 'acdt/082', kind: 'el',   artifactDir: 'acdt-breakouts/2026-06-08_082/el',   videoUrl: 'https://youtu.be/GZ8EHWnUx_k' },
  { parentPath: 'acdt/082', kind: 'cl',   artifactDir: 'acdt-breakouts/2026-06-08_082/cl',   videoUrl: 'https://youtu.be/WYVjX_QuIQo' },
  { parentPath: 'acdt/083', kind: 'el',   artifactDir: 'acdt-breakouts/2026-06-15_083/el',   videoUrl: 'https://youtu.be/3k5QNb2hzKM' },
  { parentPath: 'acdt/083', kind: 'cl',   artifactDir: 'acdt-breakouts/2026-06-15_083/cl',   videoUrl: 'https://youtu.be/dvYGLINyn-M' },
  { parentPath: 'acdt/084', kind: 'el',   artifactDir: 'acdt-breakouts/2026-06-22_084/el',   videoUrl: 'https://youtu.be/ahPaqalqYW8' },
  { parentPath: 'acdt/084', kind: 'cl',   artifactDir: 'acdt-breakouts/2026-06-22_084/cl',   videoUrl: 'https://youtu.be/2EEysqQIkME' },
];
