<?php

namespace App\Http\Requests;

use App\Models\Worker;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateWorkerProfileRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $worker = $this->route('worker') ?? $this->user();
        $workerId = $worker instanceof Worker ? $worker->id : $worker;

        return [
            'name' => ['sometimes', 'required', 'string', 'min:3', 'max:120'],
            'phone' => [
                'sometimes',
                'required',
                'string',
                'regex:/^[0-9+\-\s]{7,20}$/',
                Rule::unique('workers', 'phone')->ignore($workerId),
            ],
            'profession_id' => ['sometimes', 'required', 'integer', 'exists:professions,id'],
            'region' => ['sometimes', 'required', 'string', 'min:2', 'max:150'],
            'bio' => ['nullable', 'string', 'max:1000'],
            'experience_years' => ['sometimes', 'integer', 'min:0', 'max:60'],
            'avatar' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048'],

            // منع الفني من تعديل حالة التوثيق أو بيانات المراجعة بنفسه
            'is_verified' => ['prohibited'],
            'verification_status' => ['prohibited'],
            'rejection_reason' => ['prohibited'],
            'reviewed_at' => ['prohibited'],
        ];
    }

    public function messages(): array
    {
        return [
            'name.required' => 'اسم الفني مطلوب.',
            'name.min' => 'يجب ألا يقل الاسم عن 3 أحرف.',
            'phone.required' => 'رقم الهاتف مطلوب.',
            'phone.regex' => 'صيغة رقم الهاتف غير صحيحة.',
            'phone.unique' => 'رقم الهاتف مستخدم مسبقاً لحساب آخر.',
            'profession_id.required' => 'يجب اختيار التخصص المهني.',
            'profession_id.exists' => 'التخصص المهني المختار غير موجود.',
            'region.required' => 'المنطقة أو المدينة مطلوبة.',
            'bio.max' => 'يجب ألا تتجاوز النبذة التعريفية 1000 حرف.',
            'experience_years.integer' => 'سنوات الخبرة يجب أن تكون رقماً صحيحاً.',
            'experience_years.min' => 'سنوات الخبرة لا يمكن أن تكون قيمة سالبة.',
            'experience_years.max' => 'قيمة سنوات الخبرة غير منطقية.',
            'avatar.image' => 'يجب أن تكون الصورة الشخصية ملف صورة صالحاً.',
            'avatar.mimes' => 'صيغ الصورة المسموحة هي: jpg, jpeg, png, webp.',
            'avatar.max' => 'حجم الصورة الشخصية يجب ألا يتجاوز 2 ميجابايت.',
            'is_verified.prohibited' => 'لا يملك الفني صلاحية تعديل حالة التوثيق بنفسه.',
            'verification_status.prohibited' => 'لا يملك الفني صلاحية تعديل حالة التوثيق بنفسه.',
            'rejection_reason.prohibited' => 'لا يمكن تعديل سبب الرفض من ملف الفني.',
            'reviewed_at.prohibited' => 'لا يمكن تعديل تاريخ المراجعة من ملف الفني.',
        ];
    }
}