/** The database checks the same two rules. */
export const MAX_LOGO_LENGTH = 200_000;
const LOGO = /^data:image\/(png;base64,iVBORw0KGgo|jpeg;base64,\/9j\/)[A-Za-z0-9+/]+={0,2}$/;

export const isLogo = (value: string) => value.length <= MAX_LOGO_LENGTH && LOGO.test(value);
