/** Types for the shared passthrough list; the module itself is plain ESM so
 *  the build script can import it without a compile step. */
import type { PluginRecord } from '../src/lib/plugin-catalogue.ts'

export const WHOLE: ReadonlyArray<string>
export const ASSETS_ONLY: ReadonlyArray<string>
export const REDIRECTS: Readonly<Record<string, string>>
export function isPassthrough(pathname: string): boolean
export function createRedirects(
  plugins: ReadonlyArray<
    Pick<PluginRecord, 'id' | 'name' | 'repo' | 'builtIn' | 'addedAt'>
  >,
): Record<string, string>
