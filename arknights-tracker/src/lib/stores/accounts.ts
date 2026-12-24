import type { Readable, Writable } from "svelte/store";
import { AccountStore } from "$lib/classes/auth/accounts/AccountStore";

export interface Account {
    id: string;
    name: string;
    serverUid: string | null;
    publicServerUid?: string | null;
    serverId?: string;
}

export interface AccountUpdates {
    name?: string;
    uid?: string;
    serverId?: string;
}

export interface IAccountStore {
    accounts: Writable<Account[]>;
    selectedId: Writable<string>;
    currentAccount: Readable<Account>;

    createEmptyAccount: () => void;
    addAccount: (gameUid: string, nickname?: string | null, serverId?: string | null) => void;
    deleteAccount: (idToDelete: string) => void;
    renameAccount: (id: string, newName: string) => void;
    updateAccount: (id: string, updates: AccountUpdates) => void;
    selectAccount: (id: string) => void;
    setServerUid: (serverUid: string) => void;
    clearCurrentData: () => void;
}

export const accountStore: IAccountStore = new AccountStore() as unknown as IAccountStore;
