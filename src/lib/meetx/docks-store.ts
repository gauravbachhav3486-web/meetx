import { create } from "zustand";

type DocksState = {
  dialOpen: boolean;
  setDialOpen: (open: boolean) => void;
};

export const useDocksStore = create<DocksState>((set) => ({
  dialOpen: false,
  setDialOpen: (dialOpen) => set({ dialOpen }),
}));
