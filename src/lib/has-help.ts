/** Má stránka otáznik s nápovedou? (návod, administrácia a widgety ho nemajú) */
export const hasHelp = (pathname: string) => !/^\/(navod|admin|widget)(\/|$)/.test(pathname);
