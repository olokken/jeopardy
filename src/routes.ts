import { index, rootRoute } from '@tanstack/virtual-file-routes'

/** Every URL in the app and the file that handles it. */
export const routes = rootRoute('app/root.tsx', [index('features/home/home-page.tsx')])
