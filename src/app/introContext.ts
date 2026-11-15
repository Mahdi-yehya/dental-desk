import { createContext, useContext } from 'react'

/** false while the loading screen is still showing, so pages can hold their entrance animations. */
export const IntroContext = createContext(true)
export const useIntroDone = () => useContext(IntroContext)
