import { create } from "zustand";

type DocksState = {
  dialOpen: boolean;
  auraOpen: boolean;
  setDialOpen: (open: boolean) => void;
  setAuraOpen: (open: boolean) => void;
};

export const useDocksStore = create<DocksState>((set) => ({
  dialOpen: false,
  auraOpen: false,
  setDialOpen: (dialOpen) => set({ dialOpen }),
  setAuraOpen: (auraOpen) => set({ auraOpen }),
}));