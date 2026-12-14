/** Web MIDI input: notes (with velocity), sustain (CC64) and soft (CC67) pedals. */
export interface MidiHandlers {
  noteOn: (note: number, velocity: number) => void;
  noteOff: (note: number) => void;
  pedal: (pedal: 'sustain' | 'soft', value: number) => void;
  status: (status: 'unsupported' | 'none' | 'connected', name: string) => void;
}

export async function startMidi(h: MidiHandlers): Promise<void> {
  if (!('requestMIDIAccess' in navigator) || !window.isSecureContext) {
    h.status('unsupported', '');
    return;
  }
  try {
    const access = await navigator.requestMIDIAccess();
    const bind = (): void => {
      const inputs = [...access.inputs.values()];
      for (const input of inputs) input.onmidimessage = (e) => handle(e.data, h);
      h.status(inputs.length ? 'connected' : 'none', inputs.map((i) => i.name ?? '').join(', '));
    };
    access.onstatechange = bind;
    bind();
  } catch {
    h.status('unsupported', '');
  }
}

function handle(data: Uint8Array | null, h: MidiHandlers): void {
  if (!data || data.length < 3) return;
  const cmd = data[0] & 0xf0;
  const [, a, b] = data;
  if (cmd === 0x90 && b > 0) h.noteOn(a, b);
  else if (cmd === 0x80 || (cmd === 0x90 && b === 0)) h.noteOff(a);
  else if (cmd === 0xb0 && a === 64) h.pedal('sustain', b / 127);
  else if (cmd === 0xb0 && a === 67) h.pedal('soft', b / 127);
}
