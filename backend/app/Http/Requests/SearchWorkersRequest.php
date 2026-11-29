<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class SearchWorkersRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'profession_id' => ['nullable', 'integer', 'exists:professions,id'],
            'region' => ['nullable', 'string', 'max:100'],
            'search' => ['nullable', 'string', 'max:120'],
            'availability_status' => ['nullable', 'string', Rule::in(['available', 'busy'])],
        ];
    }

    public function messages(): array
    {
        return [
            'profession_id.integer' => 'معرّف التخصص يجب أن يكون رقماً صحيحاً.',
            'profession_id.exists' => 'التخصص المهني المختار غير موجود.',
            'region.max' => 'اسم المنطقة يجب ألا يتجاوز 100 حرف.',
            'search.max' => 'نص البحث يجب ألا يتجاوز 120 حرفاً.',
            'availability_status.in' => 'حالة التوفر يجب أن تكون available أو busy.',
        ];
    }
}