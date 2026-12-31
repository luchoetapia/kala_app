const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()

/** Sin distinguir mayúsculas ni tildes. */
export const matches = (text: string, search: string, fromStart = false) =>
  fromStart ? plain(text).startsWith(plain(search)) : plain(text).includes(plain(search.trim()))

/** El id de una opción, para que el lector de pantalla sepa cuál está marcada. */
export const optionId = (listId: string, index: number) => `${listId}-${index}`
