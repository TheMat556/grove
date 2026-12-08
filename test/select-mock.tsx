import {
	Children,
	isValidElement,
	type ReactElement,
	type ReactNode,
} from "react";

/**
 * Attrappe für "@/components/ui/select": rendert ein natives <select> aus den
 * items, damit Tests die Auswahl per fireEvent.change treffen können, ohne
 * Base-UI-Popup und Portal zu durchklicken.
 */
export function mockSelect() {
	return {
		Select({
			name,
			items = [],
			value,
			defaultValue,
			onValueChange,
			children,
		}: {
			name?: string;
			items?: ReadonlyArray<{ value: string; label: ReactNode }>;
			value?: string | null;
			defaultValue?: string;
			onValueChange?: (value: string) => void;
			children?: ReactNode;
		}) {
			const trigger = Children.toArray(children).find(
				(kid) =>
					isValidElement(kid) &&
					(!!(kid as ReactElement<{ id?: string }>).props.id ||
						!!(kid as ReactElement<{ "aria-label"?: string }>).props[
							"aria-label"
						]),
			) as ReactElement<{ id?: string; "aria-label"?: string }> | undefined;

			return (
				<select
					id={trigger?.props.id}
					name={name}
					aria-label={trigger?.props["aria-label"]}
					value={value ?? undefined}
					defaultValue={value == null ? defaultValue : undefined}
					onChange={(event) => onValueChange?.(event.target.value)}
				>
					<option value="" />
					{items.map((item) => (
						<option key={item.value} value={item.value}>
							{item.label}
						</option>
					))}
				</select>
			);
		},
		SelectTrigger: () => null,
		SelectContent: () => null,
		SelectItem: () => null,
		SelectValue: () => null,
		SelectSeparator: () => null,
	};
}
