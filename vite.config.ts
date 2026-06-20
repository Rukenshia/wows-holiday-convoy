import tailwindcss from '@tailwindcss/vite';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig, type UserConfig } from 'vite';

type VitestConfig = UserConfig & {
  test: {
    include: string[];
  };
};

const config = {
  plugins: [tailwindcss(), sveltekit()],
  test: {
    include: ['src/**/*.test.ts']
  }
} satisfies VitestConfig;

export default defineConfig(config);
