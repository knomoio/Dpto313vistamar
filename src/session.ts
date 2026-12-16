import type { Data, Names, Save } from './finance'

export type Session = {
  homeName?: string
  names: Names
  uids: [string, string]
  uid: string
  demo: boolean
  watch: (month: string, receive: (data: Data) => void, fail: () => void) => () => void
  // Current month and prior shared expenses already come from watch().
  watchPastPersonal: (
    start: string,
    end: string,
    receive: (rows: Data['movements']) => void,
    fail: () => void,
  ) => () => void
  save: Save
  logout: () => void
}
export function conflict() {
  return new Error(
    'Este registro cambió mientras lo editabas. Cierra y vuelve a abrir para revisar la última versión.',
  )
}
