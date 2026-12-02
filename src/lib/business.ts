// PLACEHOLDERS. Fill these in, and have the notice checked, before collecting real people's details.
export const BUSINESS = {
  name: "[business name]",
  contactEmail: "[contact email]",
  retention: "[how long details are kept]",
};

export const noticeIsDraft = () => Object.values(BUSINESS).some((value) => value.startsWith("["));
