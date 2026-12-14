import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: './',
  worker: { format: 'es' },
  build: { target: 'es2022', sourcemap: true, chunkSizeWarningLimit: 1600 },
  test: {
    include: ['src/**/*.test.ts', 'tests/**/*.test.ts'],
    environment: 'node',
    testTimeout: 60_000,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: ['src/render/**', 'src/ui/**', 'src/main.ts', 'src/audio/engine.ts', 'src/audio/synth.worklet.ts',
        'src/input/pointer.ts', 'src/input/midi.ts', 'src/physics/worker.ts', 'src/physics/client.ts', '**/*.d.ts', '**/*.test.ts'],
    },
  },
});
