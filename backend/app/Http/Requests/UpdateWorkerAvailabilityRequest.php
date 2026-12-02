<?php

namespace App\Http\Requests;

use App\Models\Worker;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateWorkerAvailabilityRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'availability_status' => [
                'required',
                'string',
                Rule::in([
                    Worker::AVAILABILITY_AVAILABLE,
                    Worker::AVAILABILITY_BUSY,
                ]),
            ],
            'is_verified' => ['prohibited'],
            'verification_status' => ['prohibited'],
        ];
    }

    public function messages(): array
    {
        return [
            'availability_status.required' => 'حالة التوفر مطلوبة.',
            'availability_status.in' => 'حالة التوفر يجب أن تكون إما متاح (available) أو مشغول (busy).',
            'is_verified.prohibited' => 'لا يملك الفني صلاحية تعديل حالة التوثيق بنفسه.',
            'verification_status.prohibited' => 'لا يملك الفني صلاحية تعديل حالة التوثيق بنفسه.',
        ];
    }
}