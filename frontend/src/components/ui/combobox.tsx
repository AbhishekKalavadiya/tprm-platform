
import * as React from "react"
import { Check, ChevronsUpDown, Search, X } from "lucide-react"

import { cn } from "../../lib/utils"
import { Button } from "./button"
import { Input } from "./input"

export interface ComboboxOption {
    value: string
    label: string
    [key: string]: any
}

interface ComboboxProps {
    options: ComboboxOption[]
    value: string
    onChange: (value: string) => void
    onSelect?: (option: ComboboxOption) => void
    onPreview?: (option: ComboboxOption) => void
    placeholder?: string
    emptyText?: string
    className?: string
    allowCustom?: boolean
    error?: boolean
}

export function Combobox({
    options,
    value,
    onChange,
    onSelect,
    onPreview,
    placeholder = "Select option...",
    emptyText = "No results found.",
    className,
    allowCustom = false,
    error = false
}: ComboboxProps) {
    const [open, setOpen] = React.useState(false)
    const [search, setSearch] = React.useState("")
    const [selectedIndex, setSelectedIndex] = React.useState(-1)
    const containerRef = React.useRef<HTMLDivElement>(null)
    const listRef = React.useRef<HTMLDivElement>(null)

    // Sync search text with value if not open
    React.useEffect(() => {
        if (!open) {
            const selectedOption = options.find((option) => option.value === value)
            setSearch(selectedOption ? selectedOption.label : value || "")
            setSelectedIndex(-1)
        }
    }, [value, open, options])

    const filteredOptions = React.useMemo(() => {
        if (!search) return options
        return options.filter((option) =>
            option.label.toLowerCase().includes(search.toLowerCase()) ||
            (option.email && option.email.toLowerCase().includes(search.toLowerCase()))
        )
    }, [options, search])

    // Preview change on index change
    React.useEffect(() => {
        if (open && onPreview && selectedIndex >= 0 && selectedIndex < filteredOptions.length) {
            onPreview(filteredOptions[selectedIndex])
        }
    }, [selectedIndex, open, filteredOptions, onPreview])

    // Scroll active item into view
    React.useEffect(() => {
        if (open && selectedIndex >= 0 && listRef.current) {
            const item = listRef.current.children[selectedIndex] as HTMLElement
            if (item) {
                item.scrollIntoView({ block: "nearest" })
            }
        }
    }, [selectedIndex, open])

    // Close on click outside
    React.useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
                setOpen(false)
            }
        }
        document.addEventListener("mousedown", handleClickOutside)
        return () => document.removeEventListener("mousedown", handleClickOutside)
    }, [])

    const handleSelect = (option: ComboboxOption) => {
        onChange(option.value)
        if (onSelect) onSelect(option)
        setSearch(option.label)
        setOpen(false)
        setSelectedIndex(-1)
    }

    const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (!open) {
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                setOpen(true)
                setSelectedIndex(0)
            }
            return
        }

        if (filteredOptions.length === 0) {
            if (e.key === "Escape" || e.key === "Tab") setOpen(false)
            return
        }

        switch (e.key) {
            case "ArrowDown":
                e.preventDefault()
                setSelectedIndex((prev) => {
                    const next = prev + 1
                    return next >= filteredOptions.length ? 0 : next
                })
                break
            case "ArrowUp":
                e.preventDefault()
                setSelectedIndex((prev) => {
                    const next = prev - 1
                    return next < 0 ? filteredOptions.length - 1 : next
                })
                break
            case "Enter":
                e.preventDefault()
                if (selectedIndex >= 0 && selectedIndex < filteredOptions.length) {
                    handleSelect(filteredOptions[selectedIndex])
                } else if (allowCustom && search) {
                    setOpen(false)
                }
                break
            case "Escape":
            case "Tab":
                setOpen(false)
                break
        }
    }

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const val = e.target.value
        setSearch(val)
        if (allowCustom) {
            onChange(val)
        }
        setOpen(true)
        setSelectedIndex(-1) // Reset selection when filtering
    }

    const handleInputFocus = () => {
        setOpen(true)
    }

    const clearInput = () => {
        setSearch("")
        onChange("")
        setOpen(true)
        setSelectedIndex(-1)
    }

    return (
        <div className={cn("relative w-full", className)} ref={containerRef}>
            <div className="relative">
                <Input
                    value={search}
                    onChange={handleInputChange}
                    onFocus={handleInputFocus}
                    onKeyDown={handleKeyDown}
                    placeholder={placeholder}
                    className={cn("pr-10", error && "border-red-500 focus-visible:ring-red-500")}
                />
                <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
                    {search && (
                        <button 
                            type="button" 
                            onClick={clearInput}
                            className="text-muted-foreground hover:text-foreground p-0.5"
                        >
                            <X className="h-4 w-4" />
                        </button>
                    )}
                    <ChevronsUpDown className="h-4 w-4 shrink-0 opacity-50" />
                </div>
            </div>

            {open && (
                <div 
                    className="absolute z-50 mt-1 max-h-60 w-full overflow-auto rounded-md border bg-popover text-popover-foreground shadow-md animate-in fade-in-0 zoom-in-95"
                >
                    <div ref={listRef} className="p-1">
                        {filteredOptions.length === 0 ? (
                            <div className="py-6 text-center text-sm text-muted-foreground">
                                {emptyText}
                            </div>
                        ) : (
                            filteredOptions.map((option, index) => (
                                <div
                                    key={option.value}
                                    className={cn(
                                        "relative flex w-full cursor-default select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none transition-colors",
                                        index === selectedIndex ? "bg-accent text-accent-foreground" : 
                                        value === option.value ? "bg-muted/50" : "hover:bg-accent/50"
                                    )}
                                    onClick={() => handleSelect(option)}
                                    onMouseEnter={() => setSelectedIndex(index)}
                                >
                                    <Check
                                        className={cn(
                                            "mr-2 h-4 w-4",
                                            value === option.value ? "opacity-100" : "opacity-0"
                                        )}
                                    />
                                    <div className="flex flex-col">
                                        <span className={cn(value === option.value && "font-medium")}>
                                            {option.label}
                                        </span>
                                        {option.email && (
                                            <span className="text-[10px] text-muted-foreground">{option.email}</span>
                                        )}
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </div>
            )}
        </div>
    )
}
