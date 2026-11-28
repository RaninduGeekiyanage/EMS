<?php

declare(strict_types=1);

namespace App\Http\Requests\Attendance;

use Illuminate\Foundation\Http\FormRequest;

final class ActionRegularizationRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user()?->canAny([
            'attendance.hod_approve_regularization',
            'attendance.hr_confirm_regularization',
            'hr.bypass_all',
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'decision' => ['required', 'string', 'in:approve,reject'],
            'remarks' => ['nullable', 'string', 'max:1000'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'decision.required' => 'An approval decision (approve or reject) is required.',
        ];
    }
}
