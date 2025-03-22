// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only

import { useCallback, useRef } from "react";

/**
 * Props for the useIntersectionObserver hook
 */
interface useIntersectionObserverProps {
	/** Callback function that will be called when the element enters the viewport */
	onIntersect?: () => void;
	/** Callback function that will be called when the element leaves the viewport or is unmounted */
	onLeave?: () => void;
}

/**
 * A React hook that tracks when an element enters or exits the viewport
 * using the Intersection Observer API.
 *
 * @param props - The props for the hook
 * @returns A ref object to attach to the element you want to observe
 *
 * @example
 * const MyComponent = () => {
 *   const elementRef = useIntersectionObserver({
 *     onIntersect: () => console.log('Element is now visible!')
 *   });
 *
 *   return <div ref={elementRef}>This element will be observed</div>;
 * };
 */
export const useIntersectionObserver = ({ onIntersect, onLeave }: useIntersectionObserverProps) => {
	const onIntersectRef = useRef(onIntersect);
	const onLeaveRef = useRef(onLeave);
	const observerRef = useRef<IntersectionObserver | null>(null);
	const isInViewRef = useRef(false);
	onIntersectRef.current = onIntersect;
	onLeaveRef.current = onLeave;

	return useCallback((element: HTMLElement | null) => {
		observerRef.current?.disconnect();
		observerRef.current = null;

		if (isInViewRef.current) {
			isInViewRef.current = false;
			onLeaveRef.current?.();
		}

		if (!element) return;

		observerRef.current = new IntersectionObserver(
			([entry]) => {
				if (entry.isIntersecting && !isInViewRef.current) {
					onIntersectRef.current?.();
				} else if (!entry.isIntersecting && isInViewRef.current) {
					onLeaveRef.current?.();
				}

				isInViewRef.current = entry.isIntersecting;
			},
			{
				root: null,
				rootMargin: "0px",
				threshold: 0.5
			}
		);
		observerRef.current.observe(element);
	}, []);
};
