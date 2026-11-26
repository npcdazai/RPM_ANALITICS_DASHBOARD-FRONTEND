import { useDispatch, useSelector } from "react-redux";

/** Project-standard Redux hooks (select narrowly: one value, not a whole slice). */
export const useAppDispatch = useDispatch;
export const useAppSelector = useSelector;
