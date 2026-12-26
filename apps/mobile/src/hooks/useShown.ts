import { createContext, useContext } from 'react';

/** Whether what is drawn here can be seen: false on a page beside the one shown, which then stops asking for times. */
export const ShownContext = createContext(true);
export const useShown = () => useContext(ShownContext);
