<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class RemoveWorkerAccountRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'deletion_reason' => ['required', 'string', 'min:5', 'max:500'],
        ];
    }

    public function messages(): array
    {
        return [
            'deletion_reason.required' => 'يجب كتابة سبب واضح لحذف الحساب المخالف.',
            'deletion_reason.min' => 'سبب الحذف يجب ألا يقل عن 5 أحرف.',
            'deletion_reason.max' => 'سبب الحذف يجب ألا يتجاوز 500 حرف.',
        ];
    }
}