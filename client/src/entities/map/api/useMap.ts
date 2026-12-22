import { useGetMap } from '@/shared/api/generated/product-map/product-map';

/** 서버가 계산한 맵과 문제 목록을 받아요. 받는 코드는 Orval이 만든 것이고 여기서는 맵의 이름으로 내놓기만 해요. */
export const useMap = () => useGetMap();
