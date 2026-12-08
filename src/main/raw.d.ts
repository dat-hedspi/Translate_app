/** Vite / Vitest nạp file văn bản dạng chuỗi qua hậu tố `?raw` (prompt ở `src/main/prompts`). */
declare module '*.md?raw' {
  const content: string;
  export default content;
}
