import { createContext, useCallback, useContext, useState } from "react";

const FlashContext = createContext({ flash: () => {}, items: [], close: () => {} });
export const useFlash = () => useContext(FlashContext).flash;

/** Bootstrap alerts shown at the top of the page: flash("success", "Saved") */
export function FlashProvider({ children }) {
  const [items, setItems] = useState([]);
  const flash = useCallback((type, text) => {
    const id = Date.now() + Math.random();
    setItems((l) => [...l, { id, type, text }]);
    setTimeout(() => setItems((l) => l.filter((i) => i.id !== id)), 7000);
  }, []);
  const close = (id) => setItems((l) => l.filter((i) => i.id !== id));
  return <FlashContext.Provider value={{ flash, items, close }}>{children}</FlashContext.Provider>;
}

export function FlashList() {
  const { items, close } = useContext(FlashContext);
  return items.map((i) => (
    <div key={i.id} className={`alert alert-${i.type} alert-dismissible`} role="alert">
      {i.text}
      <button type="button" className="btn-close" aria-label="Close" onClick={() => close(i.id)} />
    </div>
  ));
}