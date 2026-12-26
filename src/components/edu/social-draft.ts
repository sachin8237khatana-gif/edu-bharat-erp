/** A post started on another desk, such as Posters. It lives only until the social desk opens. */
let waiting: { body: string; image: string } | null = null;
export const leaveDraft = (body: string, image = "") => { waiting = { body, image }; };
export const takeDraft = () => { const draft = waiting; waiting = null; return draft; };
