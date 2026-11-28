<?php

declare(strict_types=1);

namespace App\Http\Requests\Roster;

use Illuminate\Foundation\Http\FormRequest;

final class StoreRosterAllocationRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user()?->can('roster.update');
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'employee_ids' => ['required', 'array', 'min:1'],
            'employee_ids.*' => ['required', 'string', 'exists:employees,id'],
            'effective_from' => ['required', 'date'],
            'effective_to' => ['required', 'date', 'after_or_equal:effective_from'],
            'pattern_id' => ['nullable', 'string', 'exists:roster_patterns,id'],
            'notes' => ['nullable', 'string', 'max:255'],
            'reassign_overlapping' => ['nullable', 'boolean'],
            'reassignment_reason' => ['nullable', 'string', 'max:255'],
        ];
    }
}
