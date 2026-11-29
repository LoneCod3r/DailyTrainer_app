// Ted's own words in Bulgarian use the informal "ти". A check for formal
// ("Вие") address forms in a text Ted wrote: second-person plural pronouns
// and verb endings ("-йте" imperatives, "-ате"/"-яте" present forms, "сте").
// Quoted content is not checked: it keeps its own approved voice.
const PRONOUNS = new Set(['вие', 'ви', 'вас', 'ваш', 'ваша', 'ваше', 'ваши', 'вашия', 'вашият', 'вашата', 'вашето', 'вашите', 'сте']);

export function formalForms(text: string): string[] {
  return (text.toLowerCase().match(/\p{L}+/gu) ?? []).filter(
    (w) => PRONOUNS.has(w) || (/йте$/u.test(w) && w.length > 4) || /^\p{L}{2,}(а|я)те$/u.test(w),
  );
}
