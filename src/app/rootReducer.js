import { combineReducers } from "@reduxjs/toolkit";
import auth from "@/features/auth/authSlice";

/*
 * Global CLIENT state only. Deliberately small:
 *   - server data (dashboards, tables, admin lists) -> TanStack Query
 *     (features/<x>/api.js), the single server-state cache;
 *   - page filters -> the URL (hooks/useGlobalFilters, useIntelFilters), so a
 *     view survives reload and can be shared;
 *   - modal / tab / form state -> local component state.
 * Add a slice here only for state that several unrelated screens share.
 */
const rootReducer = combineReducers({ auth });

export default rootReducer;
