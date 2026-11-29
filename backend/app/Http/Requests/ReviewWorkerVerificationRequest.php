<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ReviewWorkerVerificationRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'decision' => ['required', 'string', Rule::in(['approve', 'reject'])],
            'rejection_reason' => [
                'required_if:decision,reject',
                'nullable',
                'string',
                'min:5',
                'max:500',
            ],
        ];
    }

    public function messages(): array
    {
        return [
            'decision.required' => 'يرجى تحديد قرار المراجعة (اعتماد أو رفض).',
            'decision.in' => 'قرار المراجعة غير صالح؛ القيم المسموحة هي approve أو reject.',
            'rejection_reason.required_if' => 'يرجى كتابة سبب الرفض عند رفض توثيق الحساب.',
            'rejection_reason.min' => 'سبب الرفض يجب أن يكون واضحاً (5 أحرف على الأقل).',
            'rejection_reason.max' => 'سبب الرفض يجب ألا يتجاوز 500 حرف.',
        ];
    }
}